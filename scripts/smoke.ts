import { MovieBoxClient, normalizeStreams, normalizeSubject } from "../src/lib/source/moviebox";
import { rewriteManifest } from "../src/lib/media/proxy";
import { signUrl, verifySignedUrl } from "../src/lib/sign";

async function main() {
  const client = new MovieBoxClient({
    slug: "moviebox",
    name: "MovieBox",
    baseUrl: "https://h5-api.aoneroom.com",
    apiPrefix: "/wefeed-h5api-bff",
    lang: "en",
    timezone: "Asia/Dhaka"
  });

  const token = await client.ensureToken();
  console.log(`[token] ${token.length} chars`);

  const domain = await client.playDomain();
  console.log(`[domain] ${domain}`);

  const search = await client.search("avatar", 1, 5);
  const items = search.items ?? [];
  console.log(`[search] ${items.length} results`);
  for (const item of items.slice(0, 3)) {
    const normalized = normalizeSubject(item as unknown as Record<string, unknown>);
    console.log(`  - ${normalized.name} (${normalized.year ?? "?"}) type=${normalized.type} poster=${Boolean(normalized.posterUrl)}`);
  }

  const first = items[0];
  if (first) {
    const detail = await client.detail(first.subjectId, first.detailPath);
    const seasons = detail.resource?.seasons ?? [];
    console.log(`[detail] seasons=${seasons.length} ${JSON.stringify(seasons.slice(0, 2))}`);

    const season = seasons.find((s) => s.se > 0) ?? seasons[0];
    if (season) {
      const episode = season.maxEp > 0 ? 1 : 0;
      const play = await client.play({
        subjectId: first.subjectId,
        season: season.se,
        episode,
        detailPath: first.detailPath
      });
      const streams = normalizeStreams(play);
      console.log(`[play] s${season.se}e${episode} streams=${streams.length} hasResource=${play.hasResource}`);
      for (const stream of streams.slice(0, 3)) {
        console.log(`  - ${stream.quality ?? "?"} ${stream.codec ?? ""} ${stream.format} ${stream.url.slice(0, 70)}…`);
      }
    }
  }

  const sample = [
    "#EXTM3U",
    '#EXT-X-KEY:METHOD=AES-128,URI="key.bin"',
    "#EXTINF:6.0,",
    "seg-1.ts",
    "#EXTINF:6.0,",
    "https://cdn.example.com/v/seg-2.ts?token=abc",
    "#EXT-X-STREAM-INF:BANDWIDTH=800000",
    "720/index.m3u8"
  ].join("\n");

  const rewritten = rewriteManifest(sample, "https://cdn.example.com/v/index.m3u8");
  console.log("[manifest]");
  console.log(rewritten.split("\n").slice(1, 4).join("\n"));

  const signed = signUrl("https://cdn.example.com/v/index.m3u8");
  console.log(`[sign] roundtrip=${verifySignedUrl(signed) === "https://cdn.example.com/v/index.m3u8"}`);
  console.log(`[sign] tampered=${verifySignedUrl(`x${signed}`) === null}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[smoke] failed:", err);
    process.exit(1);
  });
