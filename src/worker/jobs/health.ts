import type { Job } from "bullmq";
import { createLogger } from "@/lib/logger";
import { runHealthCheck } from "@/lib/source/registry";

const log = createLogger("job:health");

export async function runHealthJob(_job: Job) {
  const results = await runHealthCheck();
  log.info("health check done", { mirrors: results.length });
  return results;
}
