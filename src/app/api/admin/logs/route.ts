import { prisma } from "@/lib/prisma";
import { handleError, ok, pagination, requireAdminApi } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const params = new URL(request.url).searchParams;
    const { page, perPage } = pagination(params);
    const action = params.get("action");

    const where = action ? { action: { contains: action } } : {};
    const [rows, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        include: { user: { select: { email: true, name: true } } }
      }),
      prisma.auditLog.count({ where })
    ]);

    return ok({ items: rows, page, perPage, total, hasMore: page * perPage < total });
  } catch (err) {
    return handleError(err);
  }
}
