import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleError, ok, requireAdminApi } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdminApi();
    const { id } = await ctx.params;
    const title = await prisma.title.findUnique({
      where: { id },
      include: {
        genres: true,
        seasons: { orderBy: { number: "asc" }, include: { episodes: { orderBy: { number: "asc" } } } }
      }
    });
    if (!title) throw new Error("Title not found");
    return ok(title);
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  overview: z.string().nullable().optional(),
  posterUrl: z.string().nullable().optional(),
  backdropUrl: z.string().nullable().optional(),
  year: z.number().int().min(1888).max(2100).nullable().optional(),
  rating: z.number().min(0).max(10).nullable().optional(),
  isAdult: z.boolean().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "HIDDEN"]).optional(),
  genreIds: z.array(z.string()).optional()
});

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAdminApi();
    const { id } = await ctx.params;
    const { genreIds, ...data } = patchSchema.parse(await request.json());

    const title = await prisma.title.update({
      where: { id },
      data: {
        ...data,
        ...(genreIds ? { genres: { set: genreIds.map((genreId) => ({ id: genreId })) } } : {})
      }
    });

    await audit({ userId: user.id, action: "title.update", target: id, meta: data, ip: clientIp(request) });
    return ok(title);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAdminApi();
    const { id } = await ctx.params;
    await prisma.title.delete({ where: { id } });
    await audit({ userId: user.id, action: "title.delete", target: id, ip: clientIp(request) });
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
