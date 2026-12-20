import type { Metadata } from "next";
import Link from "next/link";
import { listGenres } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Genres" };

export default async function GenresPage() {
  const genres = await listGenres();

  return (
    <div className="container-page py-8">
      <header className="mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-500">Browse</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Genres</h1>
      </header>

      {genres.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-6 py-20 text-center text-sm text-white/40">
          Genres appear once the crawler has indexed a few titles.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {genres.map((genre) => (
            <Link
              key={genre.slug}
              href={`/genre/${genre.slug}`}
              className="group flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.025] px-4 py-4 transition hover:border-gold-500/40 hover:bg-white/[0.05]"
            >
              <span className="truncate text-[13px] font-semibold text-white/80 group-hover:text-white">
                {genre.name}
                {genre.isAdult ? <span className="ml-2 badge badge-red">18+</span> : null}
              </span>
              <span className="text-[11px] tabular-nums text-white/30">{genre.count}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
