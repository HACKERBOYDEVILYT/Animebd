import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleError, ok, requireAdminApi } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const sourceId = new URL(request.url).searchParams.get("sourceId");
    const mirrors = await prisma.mirror.findMany({
      where: sourceId ? { sourceId } : undefined,
      orderBy: [{ sort: "asc" }, { createdAt: "asc" }]
    });
    return ok(mirrors);
  } catch (err) {
    return handleError(err);
  }
}

const createSchema = z.object({
  sourceId: z.string().min(1),
  url: z.string().url(),
  label: z.string().optional(),
  enabled: z.boolean().default(true),
  sort: z.number().int().default(0)
});

export async function POST(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = createSchema.parse(await request.json());
    const mirror = await prisma.mirror.create({ data: body });
    await audit({ userId: user.id, action: "mirror.create", target: mirror.id, meta: body, ip: clientIp(request) });
    return ok(mirror, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  url: z.string().url().optional(),
  label: z.string().optional(),
  enabled: z.boolean().optional(),
  sort: z.number().int().optional(),
  health: z.enum(["UNKNOWN", "UP", "DEGRADED", "DOWN"]).optional()
});

export async function PATCH(request: Request) {
  try {
    const user = await requireAdminApi();
    const { id, ...data } = patchSchema.parse(await request.json());
    const mirror = await prisma.mirror.update({ where: { id }, data });
    await audit({ userId: user.id, action: "mirror.update", target: id, meta: data, ip: clientIp(request) });
    return ok(mirror);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireAdminApi();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) throw new Error("id is required");
    await prisma.mirror.delete({ where: { id } });
    await audit({ userId: user.id, action: "mirror.delete", target: id, ip: clientIp(request) });
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
