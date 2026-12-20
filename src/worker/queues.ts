import { Queue, type JobsOptions } from "bullmq";
import { bullConnection } from "@/lib/redis";

export const QUEUE_NAMES = {
  import: "import",
  enrich: "enrich",
  health: "health",
  deadlink: "deadlink",
  search: "search"
} as const;

export type ImportJobPayload = {
  importJobId: string;
  mode: "full" | "incremental" | "genre" | "title";
  pages?: number;
  genre?: string;
  subjectId?: string;
  detailPath?: string;
};

export type EnrichJobPayload = { titleId: string };
export type HealthJobPayload = { scope: "all" | "source"; sourceId?: string };
export type DeadlinkJobPayload = { limit?: number };
export type SearchJobPayload = { titleId?: string; all?: boolean };

const defaultJobOptions: JobsOptions = {
  attempts: 3,
  backoff: { type: "exponential", delay: 5_000 },
  removeOnComplete: { age: 60 * 60 * 24, count: 500 },
  removeOnFail: { age: 60 * 60 * 24 * 7 }
};

declare global {
  // eslint-disable-next-line no-var
  var __queues:
    | {
        importQueue: Queue<ImportJobPayload>;
        enrichQueue: Queue<EnrichJobPayload>;
        healthQueue: Queue<HealthJobPayload>;
        deadlinkQueue: Queue<DeadlinkJobPayload>;
        searchQueue: Queue<SearchJobPayload>;
      }
    | undefined;
}

function createQueues() {
  const connection = bullConnection();
  return {
    importQueue: new Queue<ImportJobPayload>(QUEUE_NAMES.import, { connection, defaultJobOptions }),
    enrichQueue: new Queue<EnrichJobPayload>(QUEUE_NAMES.enrich, { connection, defaultJobOptions }),
    healthQueue: new Queue<HealthJobPayload>(QUEUE_NAMES.health, { connection, defaultJobOptions }),
    deadlinkQueue: new Queue<DeadlinkJobPayload>(QUEUE_NAMES.deadlink, { connection, defaultJobOptions }),
    searchQueue: new Queue<SearchJobPayload>(QUEUE_NAMES.search, { connection, defaultJobOptions })
  };
}

export const queues = global.__queues ?? createQueues();

if (process.env.NODE_ENV !== "production") {
  global.__queues = queues;
}

export const { importQueue, enrichQueue, healthQueue, deadlinkQueue, searchQueue } = queues;
