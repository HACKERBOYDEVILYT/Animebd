import { prisma } from "@/lib/prisma";
import { handleError, ok, requireAdminApi } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi();
    const [titles, seasons, episodes, streams, users, comments, pendingComments, imports, review] =
      await Promise.all([
        prisma.title.count(),
        prisma.season.count(),
        prisma.episode.count(),
        prisma.stream.count(),
        prisma.user.count(),
        prisma.comment.count(),
        prisma.comment.count({ where: { status: "PENDING" } }),
        prisma.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
        prisma.reviewItem.count({ where: { status: "PENDING" } })
      ]);

    return ok({
      titles,
      seasons,
      episodes,
      streams,
      users,
      comments,
      pendingComments,
      pendingReview: review,
      imports
    });
  } catch (err) {
    return handleError(err);
  }
}
