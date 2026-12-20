import { prisma } from "@/lib/prisma";
import { Badge, PageHeader, Panel, Stat, Table } from "@/components/admin/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [titles, episodes, streams, users, comments, pendingReview, imports, sources] =
    await Promise.all([
      prisma.title.count(),
      prisma.episode.count(),
      prisma.stream.count(),
      prisma.user.count(),
      prisma.comment.count(),
      prisma.reviewItem.count({ where: { status: "PENDING" } }),
      prisma.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
      prisma.source.findMany({ include: { _count: { select: { mirrors: true } } } })
    ]);

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Everything the crawler, the proxy and the community did." />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Titles" value={titles.toLocaleString()} />
        <Stat label="Episodes" value={episodes.toLocaleString()} />
        <Stat label="Streams" value={streams.toLocaleString()} />
        <Stat label="Users" value={users.toLocaleString()} />
        <Stat label="Comments" value={comments.toLocaleString()} />
        <Stat label="Pending review" value={pendingReview.toLocaleString()} hint="needs a human" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel>
          <div className="border-b border-white/8 px-4 py-3">
            <h2 className="text-[12px] font-bold uppercase tracking-widest text-white/45">Recent import jobs</h2>
          </div>
          <Table head={["Job", "Kind", "Status", "Processed", "Started"]}>
            {imports.map((job) => (
              <tr key={job.id}>
                <td className="font-mono text-[11px] text-white/40">{job.id.slice(-8)}</td>
                <td>{job.kind}</td>
                <td>
                  <Badge
                    tone={
                      job.status === "COMPLETED"
                        ? "green"
                        : job.status === "FAILED"
                          ? "red"
                          : job.status === "RUNNING"
                            ? "amber"
                            : "slate"
                    }
                  >
                    {job.status}
                  </Badge>
                </td>
                <td className="tabular-nums">
                  {job.processed}/{job.total || "—"}
                </td>
                <td className="text-[11px] text-white/40">
                  {job.startedAt ? formatDate(job.startedAt) : "—"}
                </td>
              </tr>
            ))}
            {imports.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[12px] text-white/35">
                  No import jobs yet.
                </td>
              </tr>
            ) : null}
          </Table>
        </Panel>

        <Panel>
          <div className="border-b border-white/8 px-4 py-3">
            <h2 className="text-[12px] font-bold uppercase tracking-widest text-white/45">Sources</h2>
          </div>
          <ul className="divide-y divide-white/5">
            {sources.map((source) => (
              <li key={source.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12.5px] font-semibold">{source.name}</span>
                  <Badge
                    tone={
                      source.health === "UP" ? "green" : source.health === "DOWN" ? "red" : "amber"
                    }
                  >
                    {source.health}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-[11px] text-white/35">{source.baseUrl}</p>
                <p className="mt-0.5 text-[11px] text-white/25">{source._count.mirrors} mirrors</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
