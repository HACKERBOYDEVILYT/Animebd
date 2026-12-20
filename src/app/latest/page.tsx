import type { Metadata } from "next";
import { PosterGrid } from "@/components/PosterGrid";
import { Pagination } from "@/components/Pagination";
import { getLatest } from "@/lib/catalog";
import { clampInt } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Latest releases" };

export default async function LatestPage({
  searchParams
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = clampInt(params.page, 1, 500, 1);

  let data: Awaited<ReturnType<typeof getLatest>> | null = null;
  let error: string | null = null;

  try {
    data = await getLatest(page, 24);
  } catch (err) {
    error = (err as Error).message;
  }

  return (
    <div className="container-page py-8">
      <header className="mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-500">Just in</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Latest releases</h1>
        <p className="mt-2 text-[13px] text-white/40">
          Every title the crawler picked up, newest first.
        </p>
      </header>

      {error ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-10 text-center text-sm text-white/50">
          Source temporarily unreachable. Try again in a moment.
        </div>
      ) : (
        <>
          <PosterGrid items={data?.items ?? []} empty="No titles indexed yet — the worker is still running." />
          <Pagination page={page} hasMore={Boolean(data?.hasMore)} basePath="/latest" />
        </>
      )}
    </div>
  );
}
