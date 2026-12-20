import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Clock, Globe2, Play, Star } from "lucide-react";
import { getTitleBySlug, syncTitleDetail } from "@/lib/catalog";
import { EpisodeList } from "@/components/EpisodeList";
import { WatchlistButton } from "@/components/WatchlistButton";
import { Comments } from "@/components/Comments";
import { prisma } from "@/lib/prisma";
import { formatDuration } from "@/lib/utils";
import { clampInt } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const title = await getTitleBySlug(slug);
  if (!title) return { title: "Not found" };
  return {
    title: title.name,
    description: title.overview?.slice(0, 180) ?? undefined,
    openGraph: {
      title: title.name,
      description: title.overview?.slice(0, 180) ?? undefined,
      images: title.posterUrl ? [title.posterUrl] : undefined
    }
  };
}

export default async function TitlePage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ season?: string }>;
}) {
  const { slug } = await params;
  const { season: seasonParam } = await searchParams;

  let title = await getTitleBySlug(slug);
  if (!title) notFound();

  if (title.seasons.length === 0) {
    try {
      await syncTitleDetail(title);
      title = (await getTitleBySlug(slug)) ?? title;
    } catch {
      /* keep the page usable even if the source is down */
    }
  }

  const settings = await prisma.setting.findUnique({ where: { key: "commentsEnabled" } });
  const commentsEnabled = settings ? settings.value !== false : true;

  const activeSeason = clampInt(seasonParam, 0, 999, title.seasons[0]?.number ?? 0);
  const firstEpisode = title.seasons.find((s) => s.number === activeSeason)?.episodes[0]?.number ?? 0;

  return (
    <div>
      <div className="relative">
        <div className="absolute inset-0 h-[420px] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={title.backdropUrl ?? title.posterUrl ?? "/placeholder-poster.svg"}
            alt=""
            className="h-full w-full object-cover opacity-25 blur-sm"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0b0b10]/70 to-[#0b0b10]" />
        </div>

        <div className="container-page relative pt-10">
          <div className="flex flex-col gap-8 md:flex-row">
            <div className="mx-auto w-[180px] shrink-0 md:mx-0 md:w-[230px]">
              <div className="poster !aspect-[2/3] shadow-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={title.posterUrl ?? "/placeholder-poster.svg"}
                  alt={title.name}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="chip !border-gold-500/40 !text-gold-400">
                  {title.type === "SERIES" ? "Series" : title.type === "MOVIE" ? "Movie" : title.type}
                </span>
                {title.isAdult ? <span className="badge badge-red">18+</span> : null}
                {title.status !== "PUBLISHED" ? <span className="badge badge-amber">{title.status}</span> : null}
              </div>

              <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                {title.name}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-white/50">
                {title.year ? (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" /> {title.year}
                  </span>
                ) : null}
                {title.runtimeMin ? (
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> {formatDuration(title.runtimeMin)}
                  </span>
                ) : null}
                {title.country ? (
                  <span className="flex items-center gap-1.5">
                    <Globe2 className="h-3.5 w-3.5" /> {title.country}
                  </span>
                ) : null}
                {title.rating ? (
                  <span className="flex items-center gap-1.5 font-semibold text-gold-400">
                    <Star className="h-3.5 w-3.5 fill-current" /> {title.rating.toFixed(1)}
                  </span>
                ) : null}
              </div>

              {title.genres.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {title.genres.map((genre) => (
                    <Link
                      key={genre.id}
                      href={`/genre/${genre.slug}`}
                      className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/60 transition hover:border-gold-500/40 hover:text-gold-400"
                    >
                      {genre.name}
                    </Link>
                  ))}
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap gap-3">
                {firstEpisode !== undefined && title.seasons.length ? (
                  <Link
                    href={`/watch/${title.slug}?season=${activeSeason}&episode=${firstEpisode}`}
                    className="btn btn-primary !px-6 !py-3"
                  >
                    <Play className="h-4 w-4 fill-current" /> Play now
                  </Link>
                ) : null}
                <WatchlistButton slug={title.slug} />
              </div>

              {title.overview ? (
                <p className="mt-6 max-w-3xl text-[13px] leading-relaxed text-white/60">{title.overview}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="container-page mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-white/50">Episodes</h2>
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
            activeSeason={activeSeason}
          />

          <Comments slug={title.slug} enabled={commentsEnabled} />
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-5">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-white/40">Details</h3>
            <dl className="space-y-2.5 text-[12px]">
              <Row label="Source" value="MovieBox" />
              <Row label="Seasons" value={String(title.seasons.length)} />
              <Row
                label="Episodes"
                value={String(title.seasons.reduce((sum, season) => sum + season.episodes.length, 0))}
              />
              <Row label="Updated" value={new Date(title.updatedAt).toLocaleDateString()} />
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-white/35">{label}</dt>
      <dd className="truncate font-medium text-white/75">{value}</dd>
    </div>
  );
}
