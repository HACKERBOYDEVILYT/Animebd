import type { Job } from "bullmq";
import { prisma } from "@/lib/prisma";
import { indexTitles, type SearchDocument } from "@/lib/meili";
import type { SearchJobPayload } from "../queues";

export async function runSearchJob(job: Job<SearchJobPayload>) {
  const where = job.data?.titleId ? { id: job.data.titleId } : { status: "PUBLISHED" as const };
  const titles = await prisma.title.findMany({
    where,
    include: { genres: { select: { name: true } } },
    take: job.data?.titleId ? 1 : 5000
  });

  const docs: SearchDocument[] = titles.map((title) => ({
    id: title.id,
    name: title.name,
    originalName: title.originalName ?? "",
    overview: title.overview ?? "",
    year: title.year,
    rating: title.rating,
    posterUrl: title.posterUrl ?? "",
    slug: title.slug,
    isAdult: title.isAdult,
    genres: title.genres.map((g) => g.name),
    type: title.type,
    popularity: title.rating ?? 0
  }));

  await indexTitles(docs);
  return { indexed: docs.length };
}
