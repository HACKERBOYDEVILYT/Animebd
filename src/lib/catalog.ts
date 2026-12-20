import type { Episode, Prisma, Season, Title } from "@prisma/client";
import { prisma } from "./prisma";
import { createLogger } from "./logger";
import { proxify } from "./sign";
import { uniqueSlug, slugify } from "./utils";
import { withFailover } from "./source/registry";
import { normalizeStreams, normalizeSubject } from "./source/moviebox";
import type { MbDetailResponse, MbListItem, MbPlayResponse } from "./source/types";

const log = createLogger("catalog");

export type Card = {
  slug: string;
  name: string;
  posterUrl: string | null;
  year: number | null;
  rating: number | null;
  type: string;
  isAdult: boolean;
  quality: string | null;
  episodeCount: number | null;
};

export type SeasonWithEpisodes = Season & { episodes: Episode[] };

export type TitleDetail = Title & {
  genres: { id: string; name: string; slug: string }[];
  seasons: SeasonWithEpisodes[];
};

const POSTER_PLACEHOLDER = "/placeholder-poster.svg";

function toCard(title: Title & { seasons?: { _count?: { episodes: number } }[] }): Card {
  return {
    slug: title.slug,
    name: title.name,
    posterUrl: title.posterUrl ?? POSTER_PLACEHOLDER,
    year: title.year,
    rating: title.rating,
    type: title.type,
    isAdult: title.isAdult,
    quality: null,
    episodeCount: null
  };
}

async function ensureGenres(genres: string[]) {
  const clean = [...new Set(genres.map((g) => g.trim()).filter(Boolean))].slice(0, 12);
  const ids: { id: string }[] = [];
  for (const name of clean) {
    const slug = slugify(name) || "unknown";
    try {
      const genre = await prisma.genre.upsert({
        where: { slug },
        update: { name },
        create: { slug, name }
      });
      ids.push({ id: genre.id });
    } catch (err) {
      log.warn("genre upsert failed", { name, err: (err as Error).message });
    }
  }
  return ids;
}

/**
 * Persists a remote subject locally (idempotent) and returns the local row.
 * Every list page funnels through here so the DB stays the single source of
 * truth for URLs, ratings and the admin panel.
 */
export async function upsertTitle(
  sourceId: string,
  subject: MbListItem | Record<string, unknown>
): Promise<Title> {
  const n = normalizeSubject(subject);
  if (!n.remoteId) throw new Error("subject without id");
  if (!n.name) return Promise.reject(new Error("subject without name"));

  const existing = await prisma.title.findUnique({
    where: { sourceId_remoteId: { sourceId, remoteId: n.remoteId } }
  });

  const genreRows = await ensureGenres(n.genres);

  const data: Prisma.TitleUncheckedCreateInput = {
    sourceId,
    remoteId: n.remoteId,
    remotePath: n.remotePath,
    slug: existing?.slug ?? uniqueSlug(n.name, n.remoteId),
    name: n.name,
    originalName: n.originalName,
    overview: n.overview,
    posterUrl: n.posterUrl,
    backdropUrl: n.backdropUrl,
    year: n.year,
    runtimeMin: n.runtimeMin,
    rating: n.rating,
    country: n.country,
    type: n.type,
    isAdult: n.isAdult,
    status: existing?.status ?? "PUBLISHED",
    lastSyncedAt: new Date()
  };

  const title = existing
    ? await prisma.title.update({
        where: { id: existing.id },
        data: {
          ...data,
          slug: existing.slug,
          genres: { set: genreRows.map((g) => ({ id: g.id })) }
        }
      })
    : await prisma.title.create({
        data: { ...data, genres: { connect: genreRows } }
      });

  return title;
}

export async function upsertMany(sourceId: string, subjects: MbListItem[]): Promise<Title[]> {
  const out: Title[] = [];
  for (const subject of subjects) {
    try {
      out.push(await upsertTitle(sourceId, subject));
    } catch (err) {
      log.warn("title upsert failed", {
        id: (subject as { subjectId?: string }).subjectId,
        err: (err as Error).message
      });
    }
  }
  return out;
}

// ------------------------------------------------------------------ reading ---

export async function getHome(): Promise<{
  hero: Card[];
  sections: { key: string; title: string; items: Card[] }[];
}> {
  const sourceId = await resolveSourceId();
  const payload = await withFailover((client) => client.home());

  const heroItems: MbListItem[] = [];
  const sections: { key: string; title: string; items: MbListItem[] }[] = [];

  for (const block of payload.operatingList ?? []) {
    const bannerItems =
      block.banner?.items?.map((item) => item.subject ?? ({ subjectId: item.subjectId, title: item.title, detailPath: item.detailPath } as MbListItem)) ??
      [];
    heroItems.push(...bannerItems.filter((i) => i?.subjectId));

    const list = [...(block.customData?.items ?? []), ...(block.subjects ?? [])].filter((i) => i?.subjectId);
    if (list.length) {
      sections.push({
        key: slugify(block.title ?? `section-${sections.length}`) || `section-${sections.length}`,
        title: block.title ?? "Featured",
        items: list
      });
    }
  }

  const heroTitles = heroItems.length ? await upsertMany(sourceId, heroItems) : [];
  const hero = heroTitles.map((t) => toCard(t));

  const mapped = await Promise.all(
    sections.slice(0, 8).map(async (section) => {
      const rows = await upsertMany(sourceId, section.items.slice(0, 24));
      return { key: section.key, title: section.title, items: rows.map((t) => toCard(t)) };
    })
  );

  return { hero: hero.slice(0, 6), sections: mapped };
}

async function resolveSourceId(): Promise<string> {
  const source = await prisma.source.findFirst({ orderBy: { priority: "asc" } });
  if (!source) throw new Error("no source configured");
  return source.id;
}

export async function getLatest(page = 1, perPage = 24): Promise<{ items: Card[]; page: number; hasMore: boolean; total: number }> {
  const sourceId = await resolveSourceId();
  const payload = await withFailover((client) => client.recentlyUpdated(page, perPage));
  const subjects = (payload.subjects ?? []).filter((s) => s?.subjectId);
  const rows = await upsertMany(sourceId, subjects);
  return {
    items: rows.map((t) => toCard(t)),
    page,
    hasMore: Boolean(payload.pager?.hasMore),
    total: Number(payload.pager?.totalCount ?? rows.length)
  };
}

export async function browse(page = 1, perPage = 24) {
  const sourceId = await resolveSourceId();
  const payload = await withFailover((client) => client.filters());
  const list = (payload.subjectList as { items?: MbListItem[]; pager?: Record<string, unknown> } | undefined) ?? {};
  const subjects = (list.items ?? []).filter((s) => s?.subjectId);
  const rows = await upsertMany(sourceId, subjects.slice(0, perPage));
  return { items: rows.map((t) => toCard(t)), page, hasMore: Boolean(list.pager?.hasMore) };
}

export async function searchRemote(query: string, page = 1, perPage = 24) {
  const sourceId = await resolveSourceId();
  const payload = await withFailover((client) => client.search(query, page, perPage));
  const subjects = (payload.items ?? []).filter((s) => s?.subjectId);
  const rows = await upsertMany(sourceId, subjects);
  return {
    items: rows.map((t) => toCard(t)),
    page,
    hasMore: Boolean(payload.pager?.hasMore),
    total: Number(payload.pager?.totalCount ?? rows.length)
  };
}

export async function getTitleBySlug(slug: string): Promise<TitleDetail | null> {
  const title = await prisma.title.findUnique({
    where: { slug },
    include: {
      genres: { select: { id: true, name: true, slug: true } },
      seasons: { orderBy: { number: "asc" }, include: { episodes: { orderBy: { number: "asc" } } } }
    }
  });
  return title;
}

export async function listGenres() {
  const genres = await prisma.genre.findMany({
    orderBy: [{ sort: "asc" }, { name: "asc" }],
    include: { _count: { select: { titles: true } } }
  });
  return genres
    .filter((g) => g._count.titles > 0 || g.isAdult)
    .map((g) => ({ slug: g.slug, name: g.name, count: g._count.titles, isAdult: g.isAdult }));
}

export async function titlesByGenre(slug: string, page = 1, perPage = 24) {
  const genre = await prisma.genre.findUnique({ where: { slug } });
  if (!genre) return { items: [] as Card[], page, hasMore: false, total: 0 };

  const where: Prisma.TitleWhereInput = { genres: { some: { id: genre.id } }, status: "PUBLISHED" };
  const [rows, total] = await Promise.all([
    prisma.title.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * perPage,
      take: perPage
    }),
    prisma.title.count({ where })
  ]);

  return {
    items: rows.map((t) => toCard(t)),
    page,
    hasMore: page * perPage < total,
    total
  };
}

// ------------------------------------------------------------------ detail ---

export async function syncTitleDetail(title: Title): Promise<MbDetailResponse> {
  const detail = await withFailover((client) => client.detail(title.remoteId, title.remotePath));
  const subject = detail.subject ?? {};

  await prisma.title.update({
    where: { id: title.id },
    data: {
      overview: subject.description ?? title.overview,
      posterUrl: subject.cover?.url ?? title.posterUrl,
      rating: subject.imdbRatingValue ? Number(subject.imdbRatingValue) || title.rating : title.rating,
      country: subject.countryName ?? title.country,
      lastSyncedAt: new Date()
    }
  });

  const seasons = detail.resource?.seasons ?? [];

  for (const season of seasons) {
    const seasonRow = await prisma.season.upsert({
      where: { titleId_number: { titleId: title.id, number: season.se } },
      update: { episodeCount: season.maxEp },
      create: {
        titleId: title.id,
        number: season.se,
        name: season.se === 0 ? "Movie" : `Season ${season.se}`,
        episodeCount: season.maxEp
      }
    });

    const total = Math.max(season.maxEp, 0);
    // Episode names live in `allEp` as `1$name#2$name`; parse when present.
    const names = new Map<number, string>();
    if (season.allEp) {
      for (const chunk of season.allEp.split("#")) {
        const idx = chunk.lastIndexOf("$");
        if (idx > 0) {
          const num = Number(chunk.slice(0, idx));
          if (Number.isFinite(num)) names.set(num, chunk.slice(idx + 1));
        }
      }
    }

    for (let ep = total === 0 ? 0 : 1; ep <= Math.max(total, 1); ep += 1) {
      await prisma.episode.upsert({
        where: { seasonId_number: { seasonId: seasonRow.id, number: ep } },
        update: { name: names.get(ep) ?? null },
        create: {
          seasonId: seasonRow.id,
          number: ep,
          name: names.get(ep) ?? null
        }
      });
      if (total === 0) break;
    }
  }

  return detail;
}

export type PlaybackStream = {
  url: string;
  directUrl: string;
  quality: string | null;
  codec: string | null;
  format: string;
};

export type Playback = {
  season: number;
  episode: number;
  streams: PlaybackStream[];
  subtitles: { label: string; language: string; url: string }[];
  next: { season: number; episode: number } | null;
  episodeId: string;
  episodeName: string | null;
  durationSec: number | null;
};

export async function resolvePlayback(
  title: TitleDetail,
  seasonNumber: number,
  episodeNumber: number
): Promise<Playback> {
  const season = title.seasons.find((s) => s.number === seasonNumber) ?? title.seasons[0];
  if (!season) throw new Error("no seasons for title");

  const episode = season.episodes.find((e) => e.number === episodeNumber) ?? season.episodes[0];
  if (!episode) throw new Error("no episodes for season");

  let streams = await prisma.stream.findMany({
    where: { episodeId: episode.id, status: { not: "DEAD" } },
    orderBy: { quality: "desc" }
  });

  if (streams.length === 0) {
    const play = await withFailover((client) =>
      client.play({
        subjectId: title.remoteId,
        season: season.number,
        episode: episode.number,
        detailPath: title.remotePath
      })
    );

    const normalized = normalizeStreams(play);
    if (normalized.length) {
      await prisma.stream.deleteMany({ where: { episodeId: episode.id } });
      await prisma.stream.createMany({
        data: normalized.map((stream) => ({
          episodeId: episode.id,
          quality: stream.quality,
          codec: stream.codec,
          format: stream.format,
          url: stream.url,
          origin: stream.origin,
          status: "UNKNOWN"
        }))
      });
      streams = await prisma.stream.findMany({
        where: { episodeId: episode.id },
        orderBy: { quality: "desc" }
      });
    }

    await persistSubtitles(episode.id, play);
  }

  const subtitles = await prisma.subtitle.findMany({ where: { episodeId: episode.id } });

  const flat = title.seasons.flatMap((s) => s.episodes.map((e) => ({ season: s.number, episode: e.number })));
  const index = flat.findIndex((e) => e.season === season.number && e.episode === episode.number);
  const next = index >= 0 && index + 1 < flat.length ? flat[index + 1] : null;

  return {
    season: season.number,
    episode: episode.number,
    episodeId: episode.id,
    episodeName: episode.name,
    durationSec: episode.duration,
    next,
    streams: streams.map((stream) => ({
      url: stream.format === "hls" ? proxify(stream.url, "hls") : proxify(stream.url, "file"),
      directUrl: stream.url,
      quality: stream.quality,
      codec: stream.codec,
      format: stream.format
    })),
    subtitles: subtitles.map((s) => ({ label: s.label, language: s.language, url: s.url }))
  };
}

async function persistSubtitles(episodeId: string, play: MbPlayResponse) {
  const raw = (play.subtitles ?? []) as unknown;
  if (!Array.isArray(raw) || raw.length === 0) return;

  const rows = raw
    .map((item) => {
      const entry = item as { url?: string; language?: string; label?: string; name?: string };
      if (!entry?.url) return null;
      return {
        episodeId,
        language: entry.language ?? "und",
        label: entry.label ?? entry.name ?? entry.language ?? "Subtitle",
        url: entry.url,
        format: /\.vtt/i.test(entry.url) ? "vtt" : "srt"
      };
    })
    .filter((r): r is { episodeId: string; language: string; label: string; url: string; format: string } => r !== null);

  if (rows.length) {
    await prisma.subtitle.deleteMany({ where: { episodeId } });
    await prisma.subtitle.createMany({ data: rows });
  }
}

export async function getEpisodeMeta(episodeId: string) {
  return prisma.episode.findUnique({
    where: { id: episodeId },
    include: { season: { include: { title: true } } }
  });
}
