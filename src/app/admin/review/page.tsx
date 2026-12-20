"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { Badge, ErrorNote, Loading, PageHeader, Panel, Table } from "@/components/admin/ui";

type Row = {
  id: string;
  reason: string;
  status: string;
  createdAt: string;
  note: string | null;
  title: { id: string; name: string; slug: string; posterUrl: string | null } | null;
};

export default function ReviewPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("PENDING");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await api<Row[]>(`/api/admin/review?status=${status}`));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, next: "APPROVED" | "REJECTED") {
    const note = next === "REJECTED" ? window.prompt("Reason (optional)") ?? undefined : undefined;
    try {
      await api("/api/admin/review", { method: "PATCH", body: JSON.stringify({ id, status: next, note }) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <PageHeader
        title="Review queue"
        subtitle="Titles the crawler flagged as adult or ambiguous — publish or hide them."
        action={
          <div className="flex gap-1.5">
            {["PENDING", "APPROVED", "REJECTED"].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatus(value)}
                className={`btn !py-1.5 !text-[11px] ${
                  status === value ? "btn-primary" : "btn-ghost"
                }`}
              >
                {value}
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
          <Table head={["Title", "Reason", "Status", "Created", "Action"]}>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  {row.title ? (
                    <Link href={`/admin/titles/${row.title.id}`} className="flex items-center gap-2 hover:text-gold-400">
                      {row.title.posterUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={row.title.posterUrl} alt="" className="h-10 w-7 rounded object-cover" referrerPolicy="no-referrer" />
                      ) : null}
                      <span className="max-w-[240px] truncate text-[12.5px] font-medium">{row.title.name}</span>
                    </Link>
                  ) : (
                    <span className="text-white/35">deleted</span>
                  )}
                </td>
                <td className="text-[11px] text-white/50">{row.reason}</td>
                <td>
                  <Badge tone={row.status === "APPROVED" ? "green" : row.status === "REJECTED" ? "red" : "amber"}>
                    {row.status}
                  </Badge>
                </td>
                <td className="text-[11px] text-white/35">{new Date(row.createdAt).toLocaleString()}</td>
                <td>
                  <div className="flex gap-1.5">
                    <button type="button" className="btn btn-primary !py-1 !text-[10px]" onClick={() => void decide(row.id, "APPROVED")}>
                      Approve
                    </button>
                    <button type="button" className="btn btn-danger !py-1 !text-[10px]" onClick={() => void decide(row.id, "REJECTED")}>
                      Reject
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[12px] text-white/35">
                  Nothing to review.
                </td>
              </tr>
            ) : null}
          </Table>
        )}
      </Panel>
    </div>
  );
}
