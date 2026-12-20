import { getLatest } from "@/lib/catalog";
import { handleError, ok, pagination } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { page, perPage } = pagination(new URL(request.url).searchParams);
    return ok(await getLatest(page, perPage));
  } catch (err) {
    return handleError(err);
  }
}
