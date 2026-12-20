import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleError, ok, requireAdminApi } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";
import { DEFAULT_SETTINGS as BASE_SETTINGS } from "@/lib/defaults";

export const dynamic = "force-dynamic";



export async function GET() {
  try {
    await requireAdminApi();
    const rows = await prisma.setting.findMany();
    const map = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    return ok({ ...BASE_SETTINGS, ...map });
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = z.record(z.unknown());

export async function PATCH(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = patchSchema.parse(await request.json());

    await Promise.all(
      Object.entries(body).map(([key, value]) =>
        prisma.setting.upsert({
          where: { key },
          update: { value: value as never },
          create: { key, value: value as never }
        })
      )
    );

    await audit({ userId: user.id, action: "settings.update", meta: body, ip: clientIp(request) });
    return ok({ updated: Object.keys(body) });
  } catch (err) {
    return handleError(err);
  }
}
