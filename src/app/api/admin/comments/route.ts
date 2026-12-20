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
    const status = params.get("status");

    const where = status ? { status: status as never } : {};
    const [rows, total] = await Promise.all([
      prisma.comment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        include: {
          user: { select: { email: true, name: true } },
          title: { select: { name: true, slug: true } }
        }
      }),
      prisma.comment.count({ where })
    ]);

    return ok({ items: rows, page, perPage, total, hasMore: page * perPage < total });
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"])
});

export async function PATCH(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = patchSchema.parse(await request.json());
    const comment = await prisma.comment.update({ where: { id: body.id }, data: { status: body.status } });
    await audit({ userId: user.id, action: `comment.${body.status.toLowerCase()}`, target: body.id, ip: clientIp(request) });
    return ok(comment);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireAdminApi();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) throw new Error("id is required");
    await prisma.comment.delete({ where: { id } });
    await audit({ userId: user.id, action: "comment.delete", target: id, ip: clientIp(request) });
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
