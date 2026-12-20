"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Badge, ErrorNote, Loading, PageHeader, Panel, Table } from "@/components/admin/ui";

type Row = {
  id: string;
  email: string | null;
  name: string | null;
  role: "USER" | "MODERATOR" | "ADMIN";
  banned: boolean;
  createdAt: string;
  _count: { comments: number; watchlist: number };
};

type Payload = { items: Row[]; page: number; total: number; hasMore: boolean };

export default function UsersPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), perPage: "20" });
      if (query.trim()) params.set("q", query.trim());
      setData(await api<Payload>(`/api/admin/users?${params.toString()}`));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(id: string, body: Record<string, unknown>) {
    try {
      await api("/api/admin/users", { method: "PATCH", body: JSON.stringify({ id, ...body }) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <PageHeader title="Users" subtitle="Roles, bans and activity." />
      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          void load();
        }}
      >
        <input className="field max-w-sm" placeholder="Email or name…" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button type="submit" className="btn btn-ghost">Search</button>
      </form>

      <ErrorNote message={error} />

      <Panel>
        {loading ? (
          <Loading />
        ) : (
          <Table head={["User", "Role", "Status", "Comments", "Watchlist", "Joined", "Action"]}>
            {(data?.items ?? []).map((row) => (
              <tr key={row.id}>
                <td>
                  <p className="text-[12.5px] font-semibold">{row.name ?? "—"}</p>
                  <p className="text-[11px] text-white/35">{row.email ?? "no email"}</p>
                </td>
                <td>
                  <select
                    value={row.role}
                    onChange={(event) => void patch(row.id, { role: event.target.value })}
                    className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px]"
                  >
                    <option value="USER">USER</option>
                    <option value="MODERATOR">MODERATOR</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </td>
                <td>{row.banned ? <Badge tone="red">banned</Badge> : <Badge tone="green">active</Badge>}</td>
                <td className="tabular-nums">{row._count.comments}</td>
                <td className="tabular-nums">{row._count.watchlist}</td>
                <td className="text-[11px] text-white/35">{new Date(row.createdAt).toLocaleDateString()}</td>
                <td className="text-right">
                  <button
                    type="button"
                    className={`btn !py-1 !text-[10px] ${row.banned ? "btn-ghost" : "btn-danger"}`}
                    onClick={() => void patch(row.id, { banned: !row.banned, banReason: row.banned ? null : "policy violation" })}
                  >
                    {row.banned ? "Unban" : "Ban"}
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}
