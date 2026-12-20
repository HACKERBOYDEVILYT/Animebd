import { getTitleBySlug, resolvePlayback, syncTitleDetail } from "@/lib/catalog";
import { handleError, ok } from "@/lib/api";
import { clampInt } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const slug = params.get("slug") ?? "";
    if (!slug) throw new Error("slug is required");

    const seasonNumber = clampInt(params.get("season"), 0, 999, 0);
    const episodeNumber = clampInt(params.get("episode"), 0, 9999, 0);

    let title = await getTitleBySlug(slug);
    if (!title) throw new Error("Title not found");

    if (title.seasons.length === 0) {
      await syncTitleDetail(title);
      title = (await getTitleBySlug(slug)) ?? title;
    }

    const playback = await resolvePlayback(title, seasonNumber, episodeNumber);
    return ok({ title: { slug: title.slug, name: title.name, posterUrl: title.posterUrl }, ...playback });
  } catch (err) {
    return handleError(err);
  }
}
