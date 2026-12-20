import type { Job } from "bullmq";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import type { DeadlinkJobPayload } from "../queues";

const log = createLogger("job:deadlink");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function probe(url: string) {
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { "user-agent": UA, range: "bytes=0-1023", referer: "https://moviebox.ph/" },
      signal: AbortSignal.timeout(12_000)
    });
    // 206 = range served, 200 = whole file, 403 = referer/expired token.
    return res.ok || res.status === 206;
  } catch {
    return false;
  }
}

export async function runDeadlinkJob(job: Job<DeadlinkJobPayload>) {
  const limit = job.data?.limit ?? 100;

  const streams = await prisma.stream.findMany({
    where: { status: { not: "DEAD" } },
    orderBy: { checkedAt: "asc" },
    take: limit
  });

  let dead = 0;
  for (const stream of streams) {
    const alive = await probe(stream.url);
    await prisma.stream.update({
      where: { id: stream.id },
      data: {
        status: alive ? "ALIVE" : "DEAD",
        checkedAt: new Date(),
        failCount: alive ? 0 : { increment: 1 }
      }
    });
    if (!alive) dead += 1;
  }

  log.info("deadlink scan finished", { checked: streams.length, dead });
  return { checked: streams.length, dead };
}
