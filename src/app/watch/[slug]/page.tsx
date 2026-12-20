import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getTitleBySlug, resolvePlayback, syncTitleDetail } from "@/lib/catalog";
import { Player } from "@/components/Player";
import { EpisodeList } from "@/components/EpisodeList";
import { auth } from "@/lib/auth";
import { clampInt } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const title = await getTitleBySlug(slug);
  return { title: title ? `Watch ${title.name}` : "Watch" };
}

export default async function WatchPage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ season?: string; episode?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;

  let title = await getTitleBySlug(slug);
  if (!title) notFound();

  if (title.seasons.length === 0) {
    try {
      await syncTitleDetail(title);
      title = (await getTitleBySlug(slug)) ?? title;
    } catch {
      /* fall through to the empty-state UI below */
    }
  }

  const seasonNumber = clampInt(query.season, 0, 999, title.seasons[0]?.number ?? 0);
  const episodeNumber = clampInt(query.episode, 0, 9999, 0);

  const session = await auth();

  let playback: Awaited<ReturnType<typeof resolvePlayback>> | null = null;
  let error: string | null = null;

  try {
    playback = await resolvePlayback(title, seasonNumber, episodeNumber);
  } catch (err) {
    error = (err as Error).message;
  }

  return (
    <div className="container-page py-6">
      <Link
        href={`/title/${title.slug}`}
        className="mb-4 inline-flex items-center gap-1 text-[12px] font-semibold text-white/45 transition hover:text-gold-400"
      >
        <ChevronLeft className="h-3.5 w-3.5" /> Back to {title.name}
      </Link>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          {playback ? (
            <Player
              titleSlug={title.slug}
              titleName={title.name}
              poster={title.backdropUrl ?? title.posterUrl}
              season={playback.season}
              episode={playback.episode}
              episodeName={playback.episodeName}
              episodeId={playback.episodeId}
              streams={playback.streams}
              subtitles={playback.subtitles}
              next={playback.next}
              signedIn={Boolean(session?.user?.id)}
            />
          ) : (
            <div className="player-shell grid place-items-center px-6 text-center">
              <div className="max-w-md">
                <p className="text-sm font-semibold">This episode is not available right now</p>
                <p className="mt-2 text-xs leading-relaxed text-white/45">
                  {error ?? "The upstream returned no streams. Try another episode or refresh the source."}
                </p>
                <Link href={`/title/${title.slug}`} className="btn btn-ghost mt-5 !py-2 !text-xs">
                  Pick another episode
                </Link>
              </div>
            </div>
          )}
        </div>

        <aside>
          <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-4">
            <h2 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-white/40">
              Episodes
            </h2>
            <EpisodeList
              slug={title.slug}
              seasons={title.seasons.map((season) => ({
                id: season.id,
                number: season.number,
                name: season.name,
                episodes: season.episodes.map((episode) => ({
                  id: episode.id,
                  number: episode.number,
                  name: episode.name,
                  duration: episode.duration
                }))
              }))}
              activeSeason={playback?.season ?? seasonNumber}
              activeEpisode={playback?.episode ?? episodeNumber}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
