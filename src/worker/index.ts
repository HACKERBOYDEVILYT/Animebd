import { Worker, type Job } from "bullmq";
import { bullConnection } from "@/lib/redis";
import { createLogger } from "@/lib/logger";
import { bootstrapSources } from "@/lib/source/registry";
import { QUEUE_NAMES, healthQueue, deadlinkQueue, searchQueue } from "./queues";
import { runImportJob } from "./jobs/import";
import { runEnrichJob } from "./jobs/enrich";
import { runHealthJob } from "./jobs/health";
import { runDeadlinkJob } from "./jobs/deadlink";
import { runSearchJob } from "./jobs/search";

const log = createLogger("worker");
const connection = bullConnection();

const handlers: Record<string, (job: Job) => Promise<unknown>> = {
  [QUEUE_NAMES.import]: (job) => runImportJob(job as never),
  [QUEUE_NAMES.enrich]: (job) => runEnrichJob(job as never),
  [QUEUE_NAMES.health]: (job) => runHealthJob(job),
  [QUEUE_NAMES.deadlink]: (job) => runDeadlinkJob(job as never),
  [QUEUE_NAMES.search]: (job) => runSearchJob(job as never)
};

async function main() {
  await bootstrapSources();

  const workers = Object.entries(handlers).map(([name, handler]) => {
    const worker = new Worker(name, handler, {
      connection,
      concurrency: name === QUEUE_NAMES.health ? 2 : 4,
      limiter: name === QUEUE_NAMES.import ? { max: 2, duration: 1000 } : undefined
    });

    worker.on("completed", (job) => log.info("job completed", { queue: name, id: job.id }));
    worker.on("failed", (job, err) =>
      log.error("job failed", { queue: name, id: job?.id, err: err.message })
    );

    return worker;
  });

  // Repeatable background jobs — the "set it and forget it" part of the product.
  await healthQueue.add(
    "health",
    { scope: "all" },
    { repeat: { pattern: "*/15 * * * *" }, jobId: "health-cron" }
  );
  await deadlinkQueue.add(
    "deadlink",
    { limit: 200 },
    { repeat: { pattern: "0 */6 * * *" }, jobId: "deadlink-cron" }
  );
  await searchQueue.add("search", { all: true }, { repeat: { pattern: "0 4 * * *" }, jobId: "search-cron" });

  log.info("worker ready", { queues: Object.keys(handlers).length, workers: workers.length });

  const shutdown = async (signal: string) => {
    log.info("shutting down", { signal });
    await Promise.all(workers.map((w) => w.close()));
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((err) => {
  log.error("worker crashed", { err: (err as Error).message });
  process.exit(1);
});
