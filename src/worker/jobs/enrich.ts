import type { Job } from "bullmq";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { syncTitleDetail } from "@/lib/catalog";
import type { EnrichJobPayload } from "../queues";

const log = createLogger("job:enrich");

export async function runEnrichJob(job: Job<EnrichJobPayload>) {
  const title = await prisma.title.findUnique({ where: { id: job.data.titleId } });
  if (!title) return { skipped: true };

  try {
    await syncTitleDetail(title);
    return { ok: true };
  } catch (err) {
    log.warn("enrich failed", { titleId: title.id, err: (err as Error).message });
    throw err;
  }
}
