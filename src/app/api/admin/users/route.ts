import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleError, ok, pagination, requireAdminApi } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const params = new URL(request.url).searchParams;
    const { page, perPage } = pagination(params);
    const q = (params.get("q") ?? "").trim();

    const where = q
      ? {
          OR: [
            { email: { contains: q, mode: "insensitive" as const } },
            { name: { contains: q, mode: "insensitive" as const } }
          ]
        }
      : {};

    const [rows, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          banned: true,
          banReason: true,
          adultEnabled: true,
          createdAt: true,
          _count: { select: { comments: true, watchlist: true } }
        }
      }),
      prisma.user.count({ where })
    ]);

    return ok({ items: rows, page, perPage, total, hasMore: page * perPage < total });
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["USER", "MODERATOR", "ADMIN"]).optional(),
  banned: z.boolean().optional(),
  banReason: z.string().nullable().optional(),
  adultEnabled: z.boolean().optional()
});

export async function PATCH(request: Request) {
  try {
    const user = await requireAdminApi();
    const { id, ...data } = patchSchema.parse(await request.json());
    if (user.role !== "ADMIN" && (data.role || data.banned !== undefined)) throw new Error("Forbidden");

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, email: true, role: true, banned: true, banReason: true, adultEnabled: true }
    });
    await audit({ userId: user.id, action: "user.update", target: id, meta: data, ip: clientIp(request) });
    return ok(updated);
  } catch (err) {
    return handleError(err);
  }
}
