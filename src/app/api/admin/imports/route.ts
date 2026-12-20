import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleError, ok, requireAdminApi } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";
import { importQueue } from "@/worker/queues";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const status = new URL(request.url).searchParams.get("status");
    const jobs = await prisma.importJob.findMany({
      where: status ? { status: status as never } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100
    });
    return ok(jobs);
  } catch (err) {
    return handleError(err);
  }
}

const createSchema = z.object({
  sourceId: z.string().min(1),
  kind: z.enum(["FULL", "INCREMENTAL", "TITLE", "GENRE"]).default("INCREMENTAL"),
  pages: z.number().int().min(1).max(200).default(5),
  genre: z.string().optional(),
  subjectId: z.string().optional(),
  detailPath: z.string().optional()
});

export async function POST(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = createSchema.parse(await request.json());

    const job = await prisma.importJob.create({
      data: {
        sourceId: body.sourceId,
        kind: body.kind,
        status: "QUEUED",
        payload: { pages: body.pages, genre: body.genre, subjectId: body.subjectId, detailPath: body.detailPath }
      }
    });

    await importQueue.add(
      "import",
      {
        importJobId: job.id,
        mode:
          body.kind === "FULL"
            ? "full"
            : body.kind === "TITLE"
              ? "title"
              : body.kind === "GENRE"
                ? "genre"
                : "incremental",
        pages: body.pages,
        genre: body.genre,
        subjectId: body.subjectId,
        detailPath: body.detailPath
      },
      { jobId: job.id }
    );

    await audit({ userId: user.id, action: "import.enqueue", target: job.id, meta: body, ip: clientIp(request) });
    return ok(job, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAdminApi();
    const body = z
      .object({ id: z.string().min(1), status: z.enum(["CANCELLED"]) })
      .parse(await request.json());
    const job = await prisma.importJob.update({ where: { id: body.id }, data: { status: body.status } });
    await audit({ userId: user.id, action: "import.cancel", target: job.id, ip: clientIp(request) });
    return ok(job);
  } catch (err) {
    return handleError(err);
  }
}
