import type { Metadata } from "next";
import { PosterGrid } from "@/components/PosterGrid";
import { Pagination } from "@/components/Pagination";
import { SearchBox } from "@/components/SearchBox";
import { searchRemote } from "@/lib/catalog";
import { clampInt } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const page = clampInt(params.page, 1, 200, 1);

  let data: Awaited<ReturnType<typeof searchRemote>> | null = null;
  let error: string | null = null;

  if (query) {
    try {
      data = await searchRemote(query, page, 24);
    } catch (err) {
      error = (err as Error).message;
    }
  }

  return (
    <div className="container-page py-8">
      <div className="mx-auto mb-10 max-w-xl">
        <SearchBox autoFocus />
      </div>

      <header className="mb-6">
        <h1 className="text-xl font-black tracking-tight sm:text-2xl">
          {query ? (
            <>
              Results for <span className="text-gold-400">“{query}”</span>
            </>
          ) : (
            "Search the catalogue"
          )}
        </h1>
        {data ? (
          <p className="mt-1 text-[12px] text-white/40">{data.total.toLocaleString()} titles found</p>
        ) : null}
      </header>

      {!query ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-6 py-20 text-center text-sm text-white/40">
          Start typing above — press Enter to search.
        </div>
      ) : error ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-10 text-center text-sm text-white/50">
          Search is unavailable right now.
        </div>
      ) : (
        <>
          <PosterGrid items={data?.items ?? []} empty={`No results for “${query}”.`} />
          <Pagination
            page={page}
            hasMore={Boolean(data?.hasMore)}
            basePath="/search"
            searchParams={{ q: query }}
          />
        </>
      )}
    </div>
  );
}
