import { createHash } from "crypto";
import { redis } from "../redis";
import { createLogger } from "../logger";
import { tokenBucket } from "../ratelimit";
import { env } from "../env";
import type {
  MbDetailResponse,
  MbHomeResponse,
  MbListItem,
  MbPlayResponse,
  MbStream,
  NormalizedStream,
  NormalizedTitle,
  SourceConfig
} from "./types";

const log = createLogger("moviebox");

export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: string,
    readonly retryable = true
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}

export class TokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenError";
  }
}

const ADULT_KEYWORDS = [
  "adult",
  "18+",
  "xxx",
  "porn",
  "erotic",
  "hentai",
  "nsfw",
  "brazzers",
  "onlyfans"
];

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

/** Mirrors the web client's X-Client-Token: `${epoch},${md5(reverse(epoch))}`. */
function clientToken() {
  const epoch = nowSeconds();
  const digest = createHash("md5").update(String(epoch).split("").reverse().join("")).digest("hex");
  return `${epoch},${digest}`;
}

function asNumber(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function yearOf(date?: string | null): number | null {
  if (!date) return null;
  const m = /^(\d{4})/.exec(date);
  return m ? Number(m[1]) : null;
}

export function isAdultTitle(subject: { title?: string; genre?: string }): boolean {
  const haystack = `${subject.title ?? ""} ${subject.genre ?? ""}`.toLowerCase();
  return ADULT_KEYWORDS.some((k) => haystack.includes(k));
}

export function normalizeSubject(subject: MbListItem | Record<string, unknown>): NormalizedTitle {
  const s = subject as Record<string, unknown>;
  const cover = (s.cover ?? {}) as { url?: string };
  const genreRaw = String(s.genre ?? "");
  const genres = genreRaw
    .split(/[,/|]/)
    .map((g) => g.trim())
    .filter(Boolean)
    .slice(0, 12);

  const subjectType = Number(s.subjectType ?? 0);
  const type: NormalizedTitle["type"] =
    subjectType === 1 ? "MOVIE" : subjectType === 2 ? "SERIES" : subjectType === 3 ? "ANIME" : "OTHER";

  return {
    remoteId: String(s.subjectId ?? ""),
    remotePath: (s.detailPath as string | undefined) ?? null,
    name: String(s.title ?? "Untitled"),
    originalName: (s.originalTitle as string | undefined) ?? null,
    overview: (s.description as string | undefined) ?? null,
    posterUrl: cover.url ?? null,
    backdropUrl: (s.backdrop as { url?: string } | undefined)?.url ?? cover.url ?? null,
    year: yearOf(s.releaseDate as string | undefined),
    runtimeMin: asNumber(s.duration) ? Math.round(Number(s.duration) / 60) : null,
    rating: asNumber(s.imdbRatingValue),
    country: (s.countryName as string | undefined) ?? null,
    type,
    isAdult: isAdultTitle({ title: s.title as string, genre: genreRaw }),
    genres
  };
}

export function normalizeStreams(play: MbPlayResponse): NormalizedStream[] {
  const buckets: { list: MbStream[]; fallback: NormalizedStream["format"] }[] = [
    { list: play.streams ?? [], fallback: "mp4" },
    { list: play.hls ?? [], fallback: "hls" },
    { list: play.dash ?? [], fallback: "dash" }
  ];

  const out: NormalizedStream[] = [];
  for (const bucket of buckets) {
    for (const stream of bucket.list) {
      const url = typeof stream.url === "string" ? stream.url : undefined;
      if (!url || !/^https?:\/\//i.test(url)) continue;
      const lower = url.split("?")[0].toLowerCase();
      const format: NormalizedStream["format"] = lower.endsWith(".m3u8")
        ? "hls"
        : lower.endsWith(".mp4")
          ? "mp4"
          : lower.endsWith(".mpd")
            ? "dash"
            : bucket.fallback;
      const resolution = asNumber(stream.resolution);
      out.push({
        url,
        quality: stream.quality ?? (resolution ? `${resolution}p` : null),
        codec: stream.codec ?? null,
        format,
        origin: (stream.origin as string | undefined) ?? null
      });
    }
  }

  // De-duplicate by url, keep highest quality first.
  const seen = new Set<string>();
  return out
    .filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)))
    .sort((a, b) => {
      const pa = Number.parseInt(a.quality ?? "0", 10) || 0;
      const pb = Number.parseInt(b.quality ?? "0", 10) || 0;
      return pb - pa;
    });
}

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  ttl?: number;
  skipCache?: boolean;
  timeoutMs?: number;
  retries?: number;
};

type CacheEnvelope<T> = { v: T; at: number };

export class MovieBoxClient {
  private readonly base: string;
  private readonly limiter;
  private readonly tokenKey: string;
  private readonly domainKey: string;
  private memoryToken: string | null = null;
  private memoryTokenExp = 0;

  constructor(readonly config: SourceConfig) {
    this.base = `${config.baseUrl.replace(/\/+$/, "")}${config.apiPrefix}`;
    this.limiter = tokenBucket(new URL(config.baseUrl).host, env.MOVIEBOX_RATE_LIMIT, env.MOVIEBOX_RATE_LIMIT);
    const host = new URL(config.baseUrl).host;
    this.tokenKey = `mb:token:${host}`;
    this.domainKey = `mb:domain:${host}`;
  }

  get apiBase() {
    return this.base;
  }

  private headers(token?: string | null): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Client-Info": JSON.stringify({ timezone: this.config.timezone }),
      "X-Request-Lang": this.config.lang,
      "X-No-High-Risk-Restrict": "0",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    } else {
      headers["X-Client-Token"] = clientToken();
    }
    return headers;
  }

  // ---------------------------------------------------------------- token ---

  private async readCachedToken(): Promise<string | null> {
    // An operator-supplied token always wins - it is the only way to get
    // playback on upstream accounts that gate streams behind a login.
    if (env.MOVIEBOX_TOKEN) return env.MOVIEBOX_TOKEN;
    if (this.memoryToken && this.memoryTokenExp > Date.now()) return this.memoryToken;
    try {
      return await redis.get(this.tokenKey);
    } catch {
      return null;
    }
  }

  private async storeToken(token: string) {
    this.memoryToken = token;
    this.memoryTokenExp = Date.now() + env.MOVIEBOX_TOKEN_TTL * 1000;
    try {
      await redis.set(this.tokenKey, token, "EX", env.MOVIEBOX_TOKEN_TTL);
    } catch (err) {
      log.warn("token cache write failed", { err: (err as Error).message });
    }
  }

  /**
   * The API hands out its bearer token in the `x-user` response header.
   * We hit the cheapest endpoint (`/home`) once and cache the token per host.
   */
  async ensureToken(force = false): Promise<string> {
    if (env.MOVIEBOX_TOKEN) return env.MOVIEBOX_TOKEN;

    if (!force) {
      const cached = await this.readCachedToken();
      if (cached) return cached;
    }

    await this.limiter.acquire();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);

    try {
      const res = await fetch(`${this.base}/home`, {
        method: "GET",
        headers: this.headers(null),
        signal: controller.signal,
        cache: "no-store"
      });

      const raw = res.headers.get("x-user");
      let token: string | null = null;

      if (raw) {
        try {
          const parsed = JSON.parse(raw) as { token?: string };
          token = parsed.token ?? null;
        } catch {
          token = null;
        }
      }

      if (!token) {
        // Fallback: `set-cookie: token=...`
        const cookie = res.headers.get("set-cookie") ?? "";
        const match = /(?:^|,\s*)token=([^;]+)/.exec(cookie);
        if (match?.[1]) token = decodeURIComponent(match[1]);
      }

      if (!token) {
        throw new TokenError(`token missing (status ${res.status})`);
      }

      await this.storeToken(token);
      log.info("token refreshed", { host: new URL(this.config.baseUrl).host });
      return token;
    } finally {
      clearTimeout(timer);
    }
  }

  async invalidateToken() {
    this.memoryToken = null;
    this.memoryTokenExp = 0;
    try {
      await redis.del(this.tokenKey);
    } catch {
      /* ignore */
    }
  }

  // -------------------------------------------------------------- request ---

  private async rawRequest<T>(path: string, options: RequestOptions): Promise<T> {
    const { method = "GET", body, timeoutMs = 20_000 } = options;
    const token = await this.ensureToken(false);

    await this.limiter.acquire();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(`${this.base}${path}`, {
        method,
        headers: {
          ...this.headers(token),
          ...(body ? { "content-type": "application/json" } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
        cache: "no-store"
      });

      // A fresh token is handed back on every response - keep the newest one.
      const rotated = res.headers.get("x-user");
      if (rotated) {
        try {
          const parsed = JSON.parse(rotated) as { token?: string };
          if (parsed.token) await this.storeToken(parsed.token);
        } catch {
          /* ignore */
        }
      }

      const text = await res.text();

      if (!res.ok) {
        throw new UpstreamError(`upstream ${res.status}`, res.status, text.slice(0, 500), res.status >= 500 || res.status === 429);
      }

      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new UpstreamError("invalid json from upstream", 502, text.slice(0, 300), true);
      }

      const envelope = json as { code?: number; reason?: string; message?: string; data?: unknown };

      if (envelope.code === 0) {
        return envelope.data as T;
      }

      const message = `${envelope.reason ?? ""} ${envelope.message ?? ""}`.toLowerCase();
      if (message.includes("token")) {
        throw new TokenError(envelope.message ?? "invalid token");
      }

      throw new UpstreamError(
        envelope.message ?? `upstream code ${envelope.code}`,
        envelope.code ?? 400,
        text.slice(0, 300),
        false
      );
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Token retry + response cache + retry on transient failures.
   * `invalid token` => drop the cached token, fetch a new one, retry once.
   */
  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { ttl = 120, skipCache = false, retries = 1 } = options;
    const cacheKey = `mb:cache:${new URL(this.config.baseUrl).host}:${createHash("sha1")
      .update(path)
      .digest("hex")}`;

    if (!skipCache && options.method !== "POST") {
      try {
        const hit = await redis.get(cacheKey);
        if (hit) return (JSON.parse(hit) as CacheEnvelope<T>).v;
      } catch {
        /* ignore cache errors */
      }
    }

    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const data = await this.rawRequest<T>(path, options);
        if (!skipCache && options.method !== "POST") {
          try {
            await redis.set(
              cacheKey,
              JSON.stringify({ v: data, at: Date.now() } satisfies CacheEnvelope<T>),
              "EX",
              ttl
            );
          } catch {
            /* ignore */
          }
        }
        return data;
      } catch (err) {
        lastError = err;
        if (err instanceof TokenError) {
          log.warn("token rejected, refreshing", { path });
          await this.invalidateToken();
          await this.ensureToken(true);
          continue;
        }
        if (err instanceof UpstreamError && err.retryable && attempt < retries) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }

    throw lastError instanceof Error ? lastError : new Error("upstream failed");
  }

  // ------------------------------------------------------------- endpoints ---

  home(): Promise<MbHomeResponse> {
    return this.request<MbHomeResponse>("/home", { ttl: 300 });
  }

  homeV2(): Promise<MbHomeResponse> {
    return this.request<MbHomeResponse>("/home-v2", { ttl: 300 });
  }

  recentlyUpdated(page = 1, perPage = 24) {
    return this.request<{ subjects?: MbListItem[]; pager?: Record<string, unknown> }>(
      `/subject/recently-updated?page=${page}&perPage=${perPage}`,
      { ttl: 180 }
    );
  }

  trending() {
    return this.request<{ subjects?: MbListItem[] }>("/subject/trending", { ttl: 600 });
  }

  search(keyword: string, page = 1, perPage = 24, subjectType = 0) {
    return this.request<{ items?: MbListItem[]; pager?: Record<string, unknown> }>(
      "/subject/search",
      {
        method: "POST",
        body: { keyword, page, perPage, subjectType },
        ttl: 120
      }
    );
  }

  detail(subjectId: string, detailPath?: string | null) {
    const qs = new URLSearchParams({ subjectId });
    if (detailPath) qs.set("detailPath", detailPath);
    return this.request<MbDetailResponse>(`/detail?${qs.toString()}`, { ttl: 300 });
  }

  play(params: { subjectId: string; season: number; episode: number; detailPath?: string | null }) {
    const qs = new URLSearchParams({
      subjectId: params.subjectId,
      se: String(params.season),
      ep: String(params.episode),
      streamSignType: "1",
      "supportCodecs[h264]": "1",
      "supportCodecs[hevc]": "2"
    });
    if (params.detailPath) qs.set("detailPath", params.detailPath);
    return this.request<MbPlayResponse>(`/subject/play?${qs.toString()}`, {
      ttl: 60,
      skipCache: false
    });
  }

  filters() {
    return this.request<Record<string, unknown>>("/subject/filter", { ttl: 3600 });
  }

  /**
   * Playback CDN domain. We must send it as `Referer` when pulling the
   * manifest / segments, otherwise the CDN answers 403.
   */
  async playDomain(): Promise<string> {
    try {
      const cached = await redis.get(this.domainKey);
      if (cached) return cached.endsWith("/") ? cached : `${cached}/`;
    } catch {
      /* ignore */
    }

    const domain = await this.request<string>("/media-player/get-domain", { ttl: 21_600 });
    const normalized = domain.endsWith("/") ? domain : `${domain}/`;
    try {
      await redis.set(this.domainKey, normalized, "EX", 21_600);
    } catch {
      /* ignore */
    }
    return normalized;
  }

  /** Cheap liveness probe used by the mirror health worker. */
  async ping(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const started = Date.now();
    try {
      await this.request<MbHomeResponse>("/home", { ttl: 30, skipCache: true, retries: 0, timeoutMs: 10_000 });
      return { ok: true, latencyMs: Date.now() - started };
    } catch (err) {
      return { ok: false, latencyMs: Date.now() - started, error: (err as Error).message };
    }
  }
}
