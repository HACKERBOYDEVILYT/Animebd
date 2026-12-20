import { proxyMedia } from "@/lib/media/proxy";
import { verifySignedUrl } from "@/lib/sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function resolve(request: Request) {
  const token = new URL(request.url).searchParams.get("t");
  return token ? verifySignedUrl(token) : null;
}

export async function GET(request: Request) {
  const url = resolve(request);
  if (!url) return new Response("Invalid or expired signature", { status: 403 });
  return proxyMedia(url, request.headers.get("range"), "GET");
}

export async function HEAD(request: Request) {
  const url = resolve(request);
  if (!url) return new Response(null, { status: 403 });
  return proxyMedia(url, request.headers.get("range"), "HEAD");
}
