import { getHome } from "@/lib/catalog";
import { handleError, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok(await getHome());
  } catch (err) {
    return handleError(err);
  }
}
