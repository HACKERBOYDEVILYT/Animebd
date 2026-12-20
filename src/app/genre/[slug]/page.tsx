import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PosterGrid } from "@/components/PosterGrid";
import { Pagination } from "@/components/Pagination";
import { titlesByGenre } from "@/lib/catalog";
import { clampInt } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const label = slug.replace(/-/g, " ");
  return { title: `${label[0]?.toUpperCase() ?? ""}${label.slice(1)}` };
}

export default async function GenrePage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const page = clampInt(pageParam, 1, 500, 1);

  const data = await titlesByGenre(slug, page, 24);
  if (!data.items.length && page === 1) notFound();

  return (
    <div className="container-page py-8">
      <header className="mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-500">Genre</p>
        <h1 className="mt-1 text-2xl font-black capitalize tracking-tight sm:text-3xl">
          {slug.replace(/-/g, " ")}
        </h1>
        <p className="mt-1 text-[12px] text-white/40">{data.total} titles</p>
      </header>

      <PosterGrid items={data.items} />
      <Pagination page={page} hasMore={data.hasMore} basePath={`/genre/${slug}`} />
    </div>
  );
}
