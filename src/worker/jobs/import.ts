import type { Job } from "bullmq";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { getSource } from "@/lib/source/registry";
import { normalizeSubject } from "@/lib/source/moviebox";
import { syncTitleDetail, upsertTitle } from "@/lib/catalog";
import { indexTitles } from "@/lib/meili";
import type { ImportJobPayload } from "../queues";

const log = createLogger("job:import");

type RemotePage = { subjects: Record<string, unknown>[]; hasMore: boolean };

async function fetchPage(
  client: Awaited<ReturnType<typeof getSource>>["client"],
  mode: ImportJobPayload["mode"],
  page: number,
  perPage: number,
  payload: ImportJobPayload
): Promise<RemotePage> {
  if (mode === "full" || mode === "genre") {
    const data = await client.filters();
    const list = (data.subjectList as { items?: Record<string, unknown>[]; pager?: { hasMore?: boolean } }) ?? {};
    return { subjects: list.items ?? [], hasMore: Boolean(list.pager?.hasMore) };
  }
  const data = await client.recentlyUpdated(page, perPage);
  return {
    subjects: (data.subjects ?? []) as unknown as Record<string, unknown>[],
    hasMore: Boolean((data.pager as { hasMore?: boolean } | undefined)?.hasMore)
  };
}

export async function runImportJob(job: Job<ImportJobPayload>) {
  const { importJobId, mode, pages = 5 } = job.data;

  const record = await prisma.importJob.findUnique({ where: { id: importJobId } });
  if (!record) {
    log.warn("import job row missing", { importJobId });
    return { skipped: true };
  }

  await prisma.importJob.update({
    where: { id: importJobId },
    data: { status: "RUNNING", startedAt: new Date() }
  });

  const { source, client } = await getSource();
  let processed = 0;
  let failed = 0;
  let page = record.page || 1;

  try {
    // Single-title mode: only hydrate one subject.
    if (mode === "title" && job.data.subjectId) {
      const detail = await client.detail(job.data.subjectId, job.data.detailPath);
      const title = await upsertTitle(source.id, detail.subject as unknown as Record<string, unknown>);
      await syncTitleDetail(title);

      const normalized = normalizeSubject(detail.subject as unknown as Record<string, unknown>);
      await indexTitles([
        {
          id: title.id,
          name: title.name,
          originalName: title.originalName ?? "",
          overview: title.overview ?? "",
          year: title.year,
          rating: title.rating,
          posterUrl: title.posterUrl ?? "",
          slug: title.slug,
          isAdult: normalized.isAdult,
          genres: normalized.genres,
          type: title.type,
          popularity: 0
        }
      ]);

      await prisma.importJob.update({
        where: { id: importJobId },
        data: { status: "COMPLETED", processed: 1, total: 1, finishedAt: new Date() }
      });
      return { processed: 1, failed: 0 };
    }

    const lastPage = page + pages - 1;
    for (; page <= lastPage; page += 1) {
      await job.updateProgress(Math.round(((page - (lastPage - pages + 1)) / pages) * 100));

      const cancelled = await prisma.importJob.findUnique({
        where: { id: importJobId },
        select: { status: true }
      });
      if (cancelled?.status === "CANCELLED") {
        log.info("import cancelled", { importJobId });
        break;
      }

      const { subjects, hasMore } = await fetchPage(client, mode, page, 24, job.data);
      if (subjects.length === 0) break;

      for (const subject of subjects) {
        try {
          const title = await upsertTitle(source.id, subject);
          processed += 1;

          if (processed <= 3) {
            // Only deep-hydrate the first few so a 200-page crawl stays fast.
            await syncTitleDetail(title);
          }

          const normalized = normalizeSubject(subject);
          if (normalized.isAdult) {
            await prisma.reviewItem.create({
              data: {
                titleId: title.id,
                reason: "adult-content",
                payload: { name: title.name, year: title.year }
              }
            });
          }
        } catch (err) {
          failed += 1;
          log.warn("subject import failed", {
            id: (subject as { subjectId?: string }).subjectId,
            err: (err as Error).message
          });
        }

        if (processed % 20 === 0) {
          await prisma.importJob.update({
            where: { id: importJobId },
            data: { processed, failed, page, cursor: String(page) }
          });
        }
      }

      if (!hasMore) break;
    }

    await prisma.importJob.update({
      where: { id: importJobId },
      data: {
        status: "COMPLETED",
        processed,
        failed,
        page,
        total: processed + failed,
        finishedAt: new Date()
      }
    });

    return { processed, failed };
  } catch (err) {
    await prisma.importJob.update({
      where: { id: importJobId },
      data: { status: "FAILED", error: (err as Error).message, processed, failed, finishedAt: new Date() }
    });
    throw err;
  }
}
