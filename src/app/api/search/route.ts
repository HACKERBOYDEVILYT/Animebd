import { searchRemote } from "@/lib/catalog";
import { handleError, ok, pagination } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const query = (params.get("q") ?? params.get("query") ?? "").trim();
    if (!query) return ok({ items: [], page: 1, hasMore: false, total: 0 });
    const { page, perPage } = pagination(params);
    return ok(await searchRemote(query, page, perPage));
  } catch (err) {
    return handleError(err);
  }
}
