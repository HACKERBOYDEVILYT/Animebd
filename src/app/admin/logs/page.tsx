"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Badge, ErrorNote, Loading, PageHeader, Panel, Table } from "@/components/admin/ui";

type Row = {
  id: string;
  action: string;
  target: string | null;
  ip: string | null;
  createdAt: string;
  meta: unknown;
  user: { email: string | null; name: string | null } | null;
};

type Payload = { items: Row[]; page: number; total: number; hasMore: boolean };

export default function LogsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), perPage: "30" });
      if (action.trim()) params.set("action", action.trim());
      setData(await api<Payload>(`/api/admin/logs?${params.toString()}`));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page, action]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader title="Audit log" subtitle="Every destructive admin action is recorded." />
      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          void load();
        }}
      >
        <input className="field max-w-xs" placeholder="Filter by action…" value={action} onChange={(event) => setAction(event.target.value)} />
        <button type="submit" className="btn btn-ghost">Filter</button>
      </form>

      <ErrorNote message={error} />

      <Panel>
        {loading ? (
          <Loading />
        ) : (
          <>
            <Table head={["Action", "Actor", "Target", "IP", "When"]}>
              {(data?.items ?? []).map((row) => (
                <tr key={row.id}>
                  <td>
                    <Badge tone={row.action.includes("delete") ? "red" : row.action.includes("update") ? "amber" : "slate"}>
                      {row.action}
                    </Badge>
                  </td>
                  <td className="text-[11px] text-white/50">{row.user?.email ?? "system"}</td>
                  <td className="max-w-[200px] truncate font-mono text-[10px] text-white/35">{row.target ?? "—"}</td>
                  <td className="font-mono text-[10px] text-white/30">{row.ip ?? "—"}</td>
                  <td className="text-[11px] text-white/35">{new Date(row.createdAt).toLocaleString()}</td>
                </tr>
              ))}
              {(data?.items ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[12px] text-white/35">
                    No entries.
                  </td>
                </tr>
              ) : null}
            </Table>

            <div className="flex items-center justify-between border-t border-white/8 px-4 py-3 text-[11px] text-white/40">
              <span>Page {data?.page ?? 1} · {data?.total ?? 0} entries</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} className="btn btn-ghost !py-1 !text-[10px]" onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Prev
                </button>
                <button type="button" disabled={!data?.hasMore} className="btn btn-ghost !py-1 !text-[10px]" onClick={() => setPage((p) => p + 1)}>
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
