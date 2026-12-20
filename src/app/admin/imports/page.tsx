"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Badge, ErrorNote, Loading, PageHeader, Panel, Table } from "@/components/admin/ui";
import type { ImportJob, Source } from "@prisma/client";

export default function ImportsPage() {
  const [jobs, setJobs] = useState<ImportJob[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pages, setPages] = useState(5);

  const load = useCallback(async () => {
    try {
      const [jobRows, sourceRows] = await Promise.all([
        api<ImportJob[]>("/api/admin/imports"),
        api<Source[]>("/api/admin/sources")
      ]);
      setJobs(jobRows);
      setSources(sourceRows);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 15_000);
    return () => clearInterval(timer);
  }, [load]);

  async function enqueue(kind: "FULL" | "INCREMENTAL" | "GENRE") {
    const source = sources[0];
    if (!source) {
      setError("Create a source first.");
      return;
    }
    try {
      await api("/api/admin/imports", {
        method: "POST",
        body: JSON.stringify({ sourceId: source.id, kind, pages })
      });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function cancel(id: string) {
    try {
      await api("/api/admin/imports", { method: "PATCH", body: JSON.stringify({ id, status: "CANCELLED" }) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <PageHeader title="Import queue" subtitle="The worker crawls pages in the background — progress updates live." />
      <ErrorNote message={error} />

      <Panel className="mb-5">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <div>
            <label htmlFor="pages" className="label">
              Pages
            </label>
            <input
              id="pages"
              type="number"
              min={1}
              max={200}
              value={pages}
              onChange={(event) => setPages(Number(event.target.value))}
              className="field w-24"
            />
          </div>
          <button type="button" className="btn btn-primary" onClick={() => void enqueue("INCREMENTAL")}>
            Incremental import
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void enqueue("FULL")}>
            Full catalogue
          </button>
        </div>
      </Panel>

      <Panel>
        {loading ? (
          <Loading />
        ) : (
          <Table head={["Job", "Kind", "Status", "Progress", "Created", ""]}>
            {jobs.map((job) => {
              const percent = job.total ? Math.round((job.processed / job.total) * 100) : 0;
              return (
                <tr key={job.id}>
                  <td className="font-mono text-[11px] text-white/45">{job.id.slice(-8)}</td>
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
                  <td className="w-40">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-gold-400" style={{ width: `${percent}%` }} />
                      </div>
                      <span className="tabular-nums text-[11px] text-white/40">
                        {job.processed}/{job.total || "?"}
                      </span>
                    </div>
                  </td>
                  <td className="text-[11px] text-white/40">{new Date(job.createdAt).toLocaleString()}</td>
                  <td className="text-right">
                    {job.status === "RUNNING" || job.status === "QUEUED" ? (
                      <button type="button" className="btn btn-danger !py-1 !text-[10px]" onClick={() => void cancel(job.id)}>
                        Cancel
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[12px] text-white/35">
                  Queue is empty.
                </td>
              </tr>
            ) : null}
          </Table>
        )}
      </Panel>
    </div>
  );
}
