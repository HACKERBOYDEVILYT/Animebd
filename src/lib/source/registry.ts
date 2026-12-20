import type { Mirror, Source } from "@prisma/client";
import { prisma } from "../prisma";
import { env, mirrorSeeds } from "../env";
import { createLogger } from "../logger";
import { MovieBoxClient, UpstreamError } from "./moviebox";

const log = createLogger("source-registry");

const clientCache = new Map<string, MovieBoxClient>();

export type SourceHandle = {
  source: Source;
  mirrors: Mirror[];
  client: MovieBoxClient;
};

function buildClient(source: Source): MovieBoxClient {
  const key = `${source.baseUrl}|${source.apiPrefix}|${source.lang}`;
  const existing = clientCache.get(key);
  if (existing) return existing;

  const client = new MovieBoxClient({
    id: source.id,
    slug: source.slug,
    name: source.name,
    baseUrl: source.baseUrl,
    apiPrefix: source.apiPrefix,
    lang: source.lang,
    timezone: source.timezone
  });
  clientCache.set(key, client);
  return client;
}

/**
 * Idempotent bootstrap: makes sure at least one Source row plus its mirror
 * list exists. Runs on every cold start of the web app / worker.
 */
export async function bootstrapSources(): Promise<Source> {
  const existing = await prisma.source.findFirst({
    where: { enabled: true },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    include: { mirrors: { orderBy: { sort: "asc" } } }
  });

  if (existing) {
    const urls = new Set([existing.baseUrl, ...existing.mirrors.map((m) => m.url)]);
    const missing = [existing.baseUrl, ...mirrorSeeds].filter((url) => !urls.has(url));
    if (missing.length) {
      await prisma.mirror.createMany({
        data: missing.map((url, index) => ({
          sourceId: existing.id,
          url,
          label: index === 1 ? "primary" : `mirror-${index}`,
          sort: index
        })),
        skipDuplicates: true
      });
    }
    return existing;
  }

  const primary = mirrorSeeds[0] ?? "https://h5-api.aoneroom.com";
  const source = await prisma.source.create({
    data: {
      name: "MovieBox",
      slug: "moviebox",
      baseUrl: primary,
      apiPrefix: env.MOVIEBOX_API_PREFIX,
      lang: env.MOVIEBOX_LANG,
      timezone: env.MOVIEBOX_TIMEZONE,
      priority: 0,
      mirrors: {
        create: mirrorSeeds.map((url, index) => ({
          url,
          label: index === 0 ? "primary" : `mirror-${index}`,
          sort: index
        }))
      }
    },
    include: { mirrors: { orderBy: { sort: "asc" } } }
  });

  log.info("source bootstrapped", { slug: source.slug, mirrors: source.mirrors.length });
  return source;
}

export async function getSource(slug?: string): Promise<SourceHandle> {
  const bootstrapped = await bootstrapSources();
  const source = slug
    ? ((await prisma.source.findUnique({
        where: { slug },
        include: { mirrors: { orderBy: { sort: "asc" } } }
      })) ?? bootstrapped)
    : bootstrapped;

  const mirrors = await prisma.mirror.findMany({
    where: { sourceId: source.id },
    orderBy: [{ sort: "asc" }]
  });

  return { source, mirrors, client: buildClient(source) };
}

function candidateUrls(source: Source, mirrors: Mirror[]): string[] {
  const ordered = [source.baseUrl, ...mirrors.filter((m) => m.enabled && m.health !== "DOWN").map((m) => m.url)];
  return [...new Set(ordered.filter(Boolean))];
}

function clientFor(source: Source, baseUrl: string): MovieBoxClient {
  if (baseUrl === source.baseUrl) return buildClient(source);
  const key = `${baseUrl}|${source.apiPrefix}|${source.lang}`;
  const existing = clientCache.get(key);
  if (existing) return existing;
  const client = new MovieBoxClient({
    id: source.id,
    slug: source.slug,
    name: source.name,
    baseUrl,
    apiPrefix: source.apiPrefix,
    lang: source.lang,
    timezone: source.timezone
  });
  clientCache.set(key, client);
  return client;
}

async function recordFailure(source: Source, baseUrl: string, error: unknown) {
  const message = (error as Error).message ?? "unknown error";
  try {
    if (baseUrl === source.baseUrl) {
      await prisma.source.update({
        where: { id: source.id },
        data: { health: "DEGRADED", lastCheckAt: new Date(), lastError: message }
      });
      return;
    }
    await prisma.mirror.updateMany({
      where: { sourceId: source.id, url: baseUrl },
      data: { health: "DOWN", lastCheckAt: new Date(), lastError: message, failCount: { increment: 1 } }
    });
  } catch (err) {
    log.warn("failed to record mirror failure", { err: (err as Error).message });
  }
}

async function recordSuccess(source: Source, baseUrl: string, latencyMs: number) {
  try {
    if (baseUrl === source.baseUrl) {
      await prisma.source.update({
        where: { id: source.id },
        data: { health: "UP", lastCheckAt: new Date(), lastError: null }
      });
      return;
    }
    await prisma.mirror.updateMany({
      where: { sourceId: source.id, url: baseUrl },
      data: { health: "UP", latencyMs, lastCheckAt: new Date(), lastError: null, failCount: 0 }
    });
  } catch (err) {
    log.warn("failed to record mirror success", { err: (err as Error).message });
  }
}

/**
 * Tries the primary host, then every healthy mirror, in priority order.
 * A dead mirror is marked DOWN in Postgres so the next request skips it.
 */
export async function withFailover<T>(
  operation: (client: MovieBoxClient, baseUrl: string) => Promise<T>,
  slug?: string
): Promise<T> {
  const handle = await getSource(slug);
  const urls = candidateUrls(handle.source, handle.mirrors);
  let lastError: unknown = new Error("no upstream mirror configured");

  for (const baseUrl of urls) {
    const started = Date.now();
    try {
      const result = await operation(clientFor(handle.source, baseUrl), baseUrl);
      await recordSuccess(handle.source, baseUrl, Date.now() - started);
      return result;
    } catch (err) {
      lastError = err;
      log.warn("mirror failed, trying next", {
        baseUrl,
        err: (err as Error).message,
        status: err instanceof UpstreamError ? err.status : undefined
      });
      await recordFailure(handle.source, baseUrl, err);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("all mirrors failed");
}

/** Background health checker used by the worker. */
export async function runHealthCheck() {
  const handle = await getSource();
  const results: { url: string; ok: boolean; latencyMs: number; error?: string }[] = [];

  for (const baseUrl of candidateUrls(handle.source, handle.mirrors)) {
    const client = clientFor(handle.source, baseUrl);
    const result = await client.ping();
    results.push({ url: baseUrl, ...result });
    if (result.ok) {
      await recordSuccess(handle.source, baseUrl, result.latencyMs);
    } else {
      await recordFailure(handle.source, baseUrl, new Error(result.error ?? "ping failed"));
    }
  }

  return results;
}
