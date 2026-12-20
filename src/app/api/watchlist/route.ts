import { prisma } from "@/lib/prisma";
import { handleError, ok, requireUserApi } from "@/lib/api";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUserApi();
    const rows = await prisma.watchlist.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { title: true }
    });
    return ok(
      rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt,
        title: {
          slug: row.title.slug,
          name: row.title.name,
          posterUrl: row.title.posterUrl,
          year: row.title.year,
          rating: row.title.rating,
          type: row.title.type,
          isAdult: row.title.isAdult
        }
      }))
    );
  } catch (err) {
    return handleError(err);
  }
}

const createSchema = z.object({ titleId: z.string().min(1).optional(), slug: z.string().min(1).optional() });

export async function POST(request: Request) {
  try {
    const user = await requireUserApi();
    const body = createSchema.parse(await request.json());
    const title = body.titleId
      ? await prisma.title.findUnique({ where: { id: body.titleId } })
      : await prisma.title.findUnique({ where: { slug: body.slug ?? "" } });
    if (!title) throw new Error("Title not found");

    const row = await prisma.watchlist.upsert({
      where: { userId_titleId: { userId: user.id, titleId: title.id } },
      update: {},
      create: { userId: user.id, titleId: title.id }
    });
    return ok({ id: row.id, titleId: title.id });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUserApi();
    const params = new URL(request.url).searchParams;
    const titleId = params.get("titleId");
    const slug = params.get("slug");
    const title = titleId
      ? await prisma.title.findUnique({ where: { id: titleId } })
      : await prisma.title.findUnique({ where: { slug: slug ?? "" } });
    if (!title) throw new Error("Title not found");

    await prisma.watchlist.deleteMany({ where: { userId: user.id, titleId: title.id } });
    return ok({ removed: true });
  } catch (err) {
    return handleError(err);
  }
}
