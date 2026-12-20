import { prisma } from "@/lib/prisma";
import { handleError, ok, pagination, requireUserApi } from "@/lib/api";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const slug = params.get("slug");
    if (!slug) return ok([]);
    const { page, perPage } = pagination(params);

    const title = await prisma.title.findUnique({ where: { slug }, select: { id: true } });
    if (!title) return ok([]);

    const rows = await prisma.comment.findMany({
      where: { titleId: title.id, status: "APPROVED", parentId: null },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      include: {
        user: { select: { name: true, image: true } },
        replies: {
          where: { status: "APPROVED" },
          orderBy: { createdAt: "asc" },
          include: { user: { select: { name: true, image: true } } }
        }
      }
    });

    return ok(rows);
  } catch (err) {
    return handleError(err);
  }
}

const createSchema = z.object({
  slug: z.string().min(1),
  body: z.string().min(2).max(2000),
  parentId: z.string().optional().nullable()
});

export async function POST(request: Request) {
  try {
    const user = await requireUserApi();
    const payload = createSchema.parse(await request.json());
    const title = await prisma.title.findUnique({ where: { slug: payload.slug }, select: { id: true } });
    if (!title) throw new Error("Title not found");

    const comment = await prisma.comment.create({
      data: {
        userId: user.id,
        titleId: title.id,
        body: payload.body,
        parentId: payload.parentId ?? null,
        status: "APPROVED"
      }
    });
    return ok(comment, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
