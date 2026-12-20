import { prisma } from "@/lib/prisma";
import { handleError, ok, pagination, requireAdminApi } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const params = new URL(request.url).searchParams;
    const { page, perPage } = pagination(params);
    const q = (params.get("q") ?? "").trim();
    const status = params.get("status");

    const where = {
      ...(q
        ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { slug: { contains: q } }] }
        : {}),
      ...(status ? { status: status as never } : {})
    };

    const [rows, total] = await Promise.all([
      prisma.title.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        include: { _count: { select: { seasons: true, comments: true } } }
      }),
      prisma.title.count({ where })
    ]);

    return ok({ items: rows, page, perPage, total, hasMore: page * perPage < total });
  } catch (err) {
    return handleError(err);
  }
}
