import { proxyManifest } from "@/lib/media/proxy";
import { verifySignedUrl } from "@/lib/sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t");
  const url = token ? verifySignedUrl(token) : null;
  if (!url) return new Response("Invalid or expired signature", { status: 403 });
  return proxyManifest(url);
}
