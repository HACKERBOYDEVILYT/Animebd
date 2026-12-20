"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Badge, ErrorNote, Loading, PageHeader, Panel, Table } from "@/components/admin/ui";

type Row = {
  id: string;
  body: string;
  status: string;
  createdAt: string;
  user: { email: string | null; name: string | null };
  title: { name: string; slug: string };
};

type Payload = { items: Row[]; page: number; total: number; hasMore: boolean };

export default function CommentsAdminPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), perPage: "20" });
      if (status) params.set("status", status);
      setData(await api<Payload>(`/api/admin/comments?${params.toString()}`));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function setStatusFor(id: string, next: string) {
    try {
      await api("/api/admin/comments", { method: "PATCH", body: JSON.stringify({ id, status: next }) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await api(`/api/admin/comments?id=${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <PageHeader
        title="Comments"
        subtitle="Moderate the community."
        action={
          <div className="flex gap-1.5">
            {["", "PENDING", "APPROVED", "REJECTED"].map((value) => (
              <button
                key={value || "all"}
                type="button"
                onClick={() => {
                  setStatus(value);
                  setPage(1);
                }}
                className={`btn !py-1.5 !text-[11px] ${status === value ? "btn-primary" : "btn-ghost"}`}
              >
                {value || "ALL"}
              </button>
            ))}
          </div>
        }
      />
      <ErrorNote message={error} />

      <Panel>
        {loading ? (
          <Loading />
        ) : (
          <Table head={["User", "Comment", "Title", "Status", "Date", "Action"]}>
            {(data?.items ?? []).map((row) => (
              <tr key={row.id}>
                <td className="text-[11px] text-white/50">{row.user.name ?? row.user.email ?? "anon"}</td>
                <td className="max-w-[320px]">
                  <p className="line-clamp-2 text-[12px] text-white/75">{row.body}</p>
                </td>
                <td className="max-w-[160px] truncate text-[11px] text-white/45">{row.title.name}</td>
                <td>
                  <Badge tone={row.status === "APPROVED" ? "green" : row.status === "REJECTED" ? "red" : "amber"}>
                    {row.status}
                  </Badge>
                </td>
                <td className="text-[11px] text-white/30">{new Date(row.createdAt).toLocaleDateString()}</td>
                <td>
                  <div className="flex gap-1.5">
                    <button type="button" className="btn btn-ghost !py-1 !text-[10px]" onClick={() => void setStatusFor(row.id, "APPROVED")}>
                      Approve
                    </button>
                    <button type="button" className="btn btn-danger !py-1 !text-[10px]" onClick={() => void remove(row.id)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {(data?.items ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[12px] text-white/35">
                  No comments.
                </td>
              </tr>
            ) : null}
          </Table>
        )}
      </Panel>
    </div>
  );
}
