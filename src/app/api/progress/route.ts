import { prisma } from "@/lib/prisma";
import { handleError, ok, requireUserApi } from "@/lib/api";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUserApi();
    const episodeId = new URL(request.url).searchParams.get("episodeId");
    if (!episodeId) return ok(null);
    const row = await prisma.watchProgress.findUnique({
      where: { userId_episodeId: { userId: user.id, episodeId } }
    });
    return ok(row);
  } catch (err) {
    return handleError(err);
  }
}

const bodySchema = z.object({
  episodeId: z.string().min(1),
  positionSec: z.number().int().min(0),
  durationSec: z.number().int().min(0).default(0)
});

export async function POST(request: Request) {
  try {
    const user = await requireUserApi();
    const body = bodySchema.parse(await request.json());
    const completed = body.durationSec > 0 && body.positionSec / body.durationSec > 0.92;

    const row = await prisma.watchProgress.upsert({
      where: { userId_episodeId: { userId: user.id, episodeId: body.episodeId } },
      update: { positionSec: body.positionSec, durationSec: body.durationSec, completed },
      create: {
        userId: user.id,
        episodeId: body.episodeId,
        positionSec: body.positionSec,
        durationSec: body.durationSec,
        completed
      }
    });
    return ok(row);
  } catch (err) {
    return handleError(err);
  }
}
