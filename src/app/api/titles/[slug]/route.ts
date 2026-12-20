import { getTitleBySlug, syncTitleDetail } from "@/lib/catalog";
import { handleError, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    let title = await getTitleBySlug(slug);
    if (!title) return handleError(new Error("Title not found"));

    if (title.seasons.length === 0) {
      await syncTitleDetail(title);
      title = (await getTitleBySlug(slug)) ?? title;
    }

    return ok(title);
  } catch (err) {
    return handleError(err);
  }
}
