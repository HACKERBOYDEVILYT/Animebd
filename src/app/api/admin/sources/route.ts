import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleError, ok, requireAdminApi } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";
import { runHealthCheck } from "@/lib/source/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi();
    const sources = await prisma.source.findMany({
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
      include: { mirrors: { orderBy: { sort: "asc" } } }
    });
    return ok(sources);
  } catch (err) {
    return handleError(err);
  }
}

const createSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  baseUrl: z.string().url(),
  apiPrefix: z.string().default("/wefeed-h5api-bff"),
  lang: z.string().default("en"),
  timezone: z.string().default("Asia/Dhaka"),
  enabled: z.boolean().default(true),
  priority: z.number().int().default(0)
});

export async function POST(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = createSchema.parse(await request.json());
    const source = await prisma.source.create({ data: body });
    await audit({ userId: user.id, action: "source.create", target: source.id, meta: body, ip: clientIp(request) });
    return ok(source, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  baseUrl: z.string().url().optional(),
  apiPrefix: z.string().optional(),
  lang: z.string().optional(),
  timezone: z.string().optional(),
  enabled: z.boolean().optional(),
  priority: z.number().int().optional(),
  healthCheck: z.boolean().optional()
});

export async function PATCH(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = patchSchema.parse(await request.json());
    const { id, healthCheck, ...data } = body;
    const source = await prisma.source.update({ where: { id }, data });
    if (healthCheck) void runHealthCheck();
    await audit({ userId: user.id, action: "source.update", target: id, meta: data, ip: clientIp(request) });
    return ok(source);
  } catch (err) {
    return handleError(err);
  }
}
