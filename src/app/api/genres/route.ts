import { listGenres } from "@/lib/catalog";
import { handleError, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok(await listGenres());
  } catch (err) {
    return handleError(err);
  }
}
