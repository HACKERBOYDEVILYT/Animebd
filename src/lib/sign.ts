import { createHmac, timingSafeEqual } from "crypto";
import { env } from "./env";

/**
 * The stream proxy is a public endpoint (it has to be, a <video> element
 * cannot send an Authorization header). To stop it from becoming an open
 * proxy we sign every URL: base64url(url) + "." + hmac(url, exp).
 */
const secret = env.PROXY_SIGNING_SECRET;

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromB64url(input: string): Buffer {
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

export function encodeUrl(url: string): string {
  return b64url(url);
}

export function decodeUrl(token: string): string | null {
  try {
    const value = fromB64url(token).toString("utf8");
    if (!/^https?:\/\//i.test(value)) return null;
    return value;
  } catch {
    return null;
  }
}

export function signUrl(url: string, ttlSeconds = 60 * 60 * 6): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${url}|${exp}`;
  const sig = b64url(createHmac("sha256", secret).update(payload).digest());
  return `${encodeUrl(url)}.${exp}.${sig}`;
}

export function verifySignedUrl(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [encoded, expRaw, sig] = parts;
  const url = decodeUrl(encoded);
  if (!url) return null;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return null;
  const expected = b64url(
    createHmac("sha256", secret).update(`${url}|${exp}`).digest()
  );
  try {
    if (
      sig.length === expected.length &&
      timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    ) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

/** Build a browser-facing proxy url for a media resource. */
export function proxify(url: string, kind: "hls" | "file"): string {
  return `/api/proxy/${kind}?t=${signUrl(url)}`;
}
