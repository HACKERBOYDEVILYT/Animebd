import { titlesByGenre } from "@/lib/catalog";
import { handleError, ok, pagination } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const { page, perPage } = pagination(new URL(request.url).searchParams);
    return ok(await titlesByGenre(slug, page, perPage));
  } catch (err) {
    return handleError(err);
  }
}
