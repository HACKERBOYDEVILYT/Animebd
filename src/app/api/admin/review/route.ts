import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleError, ok, requireAdminApi } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const status = new URL(request.url).searchParams.get("status") ?? "PENDING";
    const items = await prisma.reviewItem.findMany({
      where: { status: status as never },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { title: { select: { id: true, name: true, slug: true, posterUrl: true } } }
    });
    return ok(items);
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().optional()
});

export async function PATCH(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = patchSchema.parse(await request.json());
    const item = await prisma.reviewItem.update({
      where: { id: body.id },
      data: { status: body.status, note: body.note }
    });

    if (item.titleId) {
      await prisma.title.update({
        where: { id: item.titleId },
        data: { status: body.status === "APPROVED" ? "PUBLISHED" : "HIDDEN" }
      });
    }

    await audit({ userId: user.id, action: `review.${body.status.toLowerCase()}`, target: item.id, ip: clientIp(request) });
    return ok(item);
  } catch (err) {
    return handleError(err);
  }
}
