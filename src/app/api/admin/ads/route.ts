import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleError, ok, requireAdminApi } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi();
    return ok(await prisma.ad.findMany({ orderBy: { createdAt: "desc" } }));
  } catch (err) {
    return handleError(err);
  }
}

const createSchema = z.object({
  name: z.string().min(1),
  slot: z.enum(["header", "sidebar", "pre-roll", "footer"]),
  html: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  linkUrl: z.string().url().optional().nullable(),
  enabled: z.boolean().default(true),
  weight: z.number().int().min(1).max(10).default(1)
});

export async function POST(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = createSchema.parse(await request.json());
    const ad = await prisma.ad.create({ data: body });
    await audit({ userId: user.id, action: "ad.create", target: ad.id, meta: body, ip: clientIp(request) });
    return ok(ad, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = createSchema.partial().extend({ id: z.string().min(1) });

export async function PATCH(request: Request) {
  try {
    const user = await requireAdminApi();
    const { id, ...data } = patchSchema.parse(await request.json());
    const ad = await prisma.ad.update({ where: { id }, data });
    await audit({ userId: user.id, action: "ad.update", target: id, meta: data, ip: clientIp(request) });
    return ok(ad);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireAdminApi();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) throw new Error("id is required");
    await prisma.ad.delete({ where: { id } });
    await audit({ userId: user.id, action: "ad.delete", target: id, ip: clientIp(request) });
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
