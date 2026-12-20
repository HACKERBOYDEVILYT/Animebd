"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { Badge, ErrorNote, Loading, PageHeader, Panel, Table } from "@/components/admin/ui";

type Row = {
  id: string;
  name: string;
  slug: string;
  status: string;
  isAdult: boolean;
  year: number | null;
  rating: number | null;
  posterUrl: string | null;
  updatedAt: string;
  _count: { seasons: number; comments: number };
};

type Payload = { items: Row[]; page: number; total: number; hasMore: boolean };

export default function TitlesAdminPage() {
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
      setData(await api<Payload>(`/api/admin/titles?${params.toString()}`));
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

  return (
    <div>
      <PageHeader title="Titles" subtitle="Edit metadata, publish or hide, and inspect seasons." />

      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          void load();
        }}
      >
        <input
          className="field max-w-sm"
          placeholder="Search by name or slug…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" className="btn btn-ghost">
          Search
        </button>
      </form>

      <ErrorNote message={error} />

      <Panel>
        {loading ? (
          <Loading />
        ) : (
          <>
            <Table head={["", "Name", "Status", "Seasons", "Comments", "Year", "Updated"]}>
              {(data?.items ?? []).map((row) => (
                <tr key={row.id}>
                  <td className="w-10">
                    {row.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.posterUrl} alt="" className="h-12 w-8 rounded object-cover" referrerPolicy="no-referrer" />
                    ) : null}
                  </td>
                  <td>
                    <Link href={`/admin/titles/${row.id}`} className="block max-w-[280px] truncate text-[12.5px] font-semibold hover:text-gold-400">
                      {row.name}
                    </Link>
                    <span className="font-mono text-[10px] text-white/30">{row.slug}</span>
                  </td>
                  <td>
                    <Badge tone={row.status === "PUBLISHED" ? "green" : row.status === "HIDDEN" ? "red" : "slate"}>
                      {row.status}
                    </Badge>
                    {row.isAdult ? <span className="ml-1 badge badge-red">18+</span> : null}
                  </td>
                  <td className="tabular-nums">{row._count.seasons}</td>
                  <td className="tabular-nums">{row._count.comments}</td>
                  <td className="tabular-nums text-white/50">{row.year ?? "—"}</td>
                  <td className="text-[11px] text-white/35">{new Date(row.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </Table>

            <div className="flex items-center justify-between border-t border-white/8 px-4 py-3 text-[11px] text-white/40">
              <span>
                Page {data?.page ?? 1} · {data?.total ?? 0} titles
              </span>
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
