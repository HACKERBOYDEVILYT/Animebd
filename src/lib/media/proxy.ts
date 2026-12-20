import { env } from "../env";
import { createLogger } from "../logger";
import { proxify } from "../sign";
import { getSource } from "../source/registry";

const log = createLogger("media-proxy");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MANIFEST_EXTENSIONS = [".m3u8", ".m3u"];

export function isManifest(url: string): boolean {
  const path = url.split("?")[0].toLowerCase();
  return MANIFEST_EXTENSIONS.some((ext) => path.endsWith(ext));
}

export async function playbackReferer(): Promise<string> {
  try {
    const { client } = await getSource();
    return await client.playDomain();
  } catch (err) {
    log.warn("play domain lookup failed, falling back", { err: (err as Error).message });
    return "https://moviebox.ph/";
  }
}

function upstreamHeaders(referer: string, extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  if (!headers.has("user-agent")) headers.set("user-agent", UA);
  if (!headers.has("referer")) headers.set("referer", referer);
  if (!headers.has("origin")) headers.set("origin", new URL(referer).origin);
  headers.set("accept", headers.get("accept") ?? "*/*");
  return headers;
}

/**
 * Rewrites every URI inside an HLS manifest so the browser keeps talking to
 * us. Manifests stay on /api/proxy/hls, media segments go to /api/proxy/file
 * (which honours Range requests and therefore supports seeking).
 */
export function rewriteManifest(manifest: string, baseUrl: string): string {
  const resolve = (uri: string) => {
    try {
      return new URL(uri, baseUrl).toString();
    } catch {
      return uri;
    }
  };

  const proxyFor = (absolute: string) =>
    proxify(absolute, isManifest(absolute) ? "hls" : "file");

  return manifest
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      if (trimmed.startsWith("#")) {
        // #EXT-X-KEY / #EXT-X-MAP / #EXT-X-MEDIA all carry URI="..."
        if (trimmed.includes('URI="')) {
          return trimmed.replace(/URI="([^"]+)"/g, (_m, uri: string) => `URI="${proxyFor(resolve(uri))}"`);
        }
        return line;
      }

      return proxyFor(resolve(trimmed));
    })
    .join("\n");
}

export type UpstreamResult = {
  status: number;
  headers: Headers;
  body: ReadableStream<Uint8Array> | null;
};

async function fetchUpstream(url: string, init?: RequestInit, redirects = 0): Promise<Response> {
  const referer = await playbackReferer();
  const res = await fetch(url, {
    ...init,
    headers: upstreamHeaders(referer, init?.headers),
    redirect: "manual",
    cache: "no-store"
  });

  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get("location");
    if (location && redirects < env.PROXY_MAX_REDIRECTS) {
      const next = new URL(location, url).toString();
      return fetchUpstream(next, init, redirects + 1);
    }
  }

  return res;
}

/** Proxies an HLS manifest, rewriting every nested URI. */
export async function proxyManifest(url: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetchUpstream(url, { method: "GET" });
  } catch (err) {
    log.error("manifest fetch failed", { url: url.slice(0, 120), err: (err as Error).message });
    return new Response("upstream unreachable", { status: 502 });
  }

  if (!res.ok || !res.body) {
    return new Response(`upstream ${res.status}`, { status: res.status === 404 ? 404 : 502 });
  }

  const text = await res.text();
  const rewritten = rewriteManifest(text, res.url || url);

  return new Response(rewritten, {
    status: 200,
    headers: {
      "content-type": "application/vnd.apple.mpegurl; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "range,content-type",
      "access-control-expose-headers": "content-length,content-range,accept-ranges"
    }
  });
}

/**
 * Byte range proxy for MP4 / TS segments.
 * Forwards `Range` upstream, mirrors 206 + Content-Range back, and streams the
 * body (never buffers the whole file - a 4K episode is several gigabytes).
 */
export async function proxyMedia(url: string, range?: string | null, method = "GET"): Promise<Response> {
  const headers: Record<string, string> = {};
  if (range) headers.range = range;

  let res: Response;
  try {
    res = await fetchUpstream(url, { method, headers });
  } catch (err) {
    log.error("media fetch failed", { url: url.slice(0, 120), err: (err as Error).message });
    return new Response("upstream unreachable", { status: 502 });
  }

  if (res.status === 416) {
    return new Response(null, {
      status: 416,
      headers: {
        "content-range": res.headers.get("content-range") ?? "",
        "accept-ranges": "bytes"
      }
    });
  }

  if (!res.ok && res.status !== 304) {
    return new Response(`upstream ${res.status}`, { status: res.status === 404 ? 404 : 502 });
  }

  const outHeaders = new Headers();
  const copy = [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "etag",
    "last-modified"
  ];
  for (const key of copy) {
    const value = res.headers.get(key);
    if (value) outHeaders.set(key, value);
  }
  if (!outHeaders.has("accept-ranges")) outHeaders.set("accept-ranges", "bytes");
  if (!outHeaders.has("content-type")) outHeaders.set("content-type", "video/mp4");
  outHeaders.set("cache-control", "public, max-age=3600");
  outHeaders.set("access-control-allow-origin", "*");
  outHeaders.set("access-control-allow-headers", "range,content-type");
  outHeaders.set("access-control-expose-headers", "content-length,content-range,accept-ranges");

  const status = method === "HEAD" ? 200 : res.status;

  return new Response(method === "HEAD" ? null : res.body, {
    status,
    headers: outHeaders
  });
}
