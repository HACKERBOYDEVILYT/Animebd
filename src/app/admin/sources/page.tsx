"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Badge, ErrorNote, Loading, PageHeader, Panel, Table } from "@/components/admin/ui";
import type { Mirror, Source } from "@prisma/client";

type Row = Source & { mirrors: Mirror[] };

export default function SourcesAdminPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", slug: "", baseUrl: "", apiPrefix: "/wefeed-h5api-bff" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await api<Row[]>("/api/admin/sources"));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(source: Row, field: "enabled") {
    try {
      await api(`/api/admin/sources`, {
        method: "PATCH",
        body: JSON.stringify({ id: source.id, [field]: !source[field] })
      });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function healthCheck(source: Row) {
    try {
      await api(`/api/admin/sources`, {
        method: "PATCH",
        body: JSON.stringify({ id: source.id, healthCheck: true })
      });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function addMirror(source: Row) {
    const url = window.prompt("Mirror base URL (https://…)");
    if (!url) return;
    try {
      await api("/api/admin/mirrors", { method: "POST", body: JSON.stringify({ sourceId: source.id, url }) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function removeMirror(id: string) {
    try {
      await api(`/api/admin/mirrors?id=${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function createSource(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api("/api/admin/sources", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", slug: "", baseUrl: "", apiPrefix: "/wefeed-h5api-bff" });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <PageHeader title="Sources & mirrors" subtitle="Upstream hosts, failover order and health." />
      <ErrorNote message={error} />

      {loading ? (
        <Panel>
          <Loading />
        </Panel>
      ) : (
        <div className="space-y-5">
          {rows.map((source) => (
            <Panel key={source.id}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-sm font-bold">{source.name}</h2>
                    <Badge tone={source.health === "UP" ? "green" : source.health === "DOWN" ? "red" : "amber"}>
                      {source.health}
                    </Badge>
                    {!source.enabled ? <Badge tone="slate">disabled</Badge> : null}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-white/35">
                    {source.baseUrl}
                    {source.apiPrefix}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn btn-ghost !py-1.5 !text-[11px]" onClick={() => void healthCheck(source)}>
                    Health check
                  </button>
                  <button type="button" className="btn btn-ghost !py-1.5 !text-[11px]" onClick={() => void addMirror(source)}>
                    + Mirror
                  </button>
                  <button type="button" className="btn btn-ghost !py-1.5 !text-[11px]" onClick={() => void toggle(source, "enabled")}>
                    {source.enabled ? "Disable" : "Enable"}
                  </button>
                </div>
              </div>

              <Table head={["Mirror", "Health", "Latency", "Failures", ""]}>
                {source.mirrors.map((mirror) => (
                  <tr key={mirror.id}>
                    <td className="max-w-[420px] truncate font-mono text-[11px]">{mirror.url}</td>
                    <td>
                      <Badge tone={mirror.health === "UP" ? "green" : mirror.health === "DOWN" ? "red" : "slate"}>
                        {mirror.health}
                      </Badge>
                    </td>
                    <td className="tabular-nums text-white/50">{mirror.latencyMs ? `${mirror.latencyMs} ms` : "—"}</td>
                    <td className="tabular-nums text-white/50">{mirror.failCount}</td>
                    <td className="text-right">
                      <button type="button" className="btn btn-danger !py-1 !text-[10px]" onClick={() => void removeMirror(mirror.id)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </Table>
            </Panel>
          ))}

          <Panel>
            <form onSubmit={createSource} className="grid gap-3 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <h2 className="text-[12px] font-bold uppercase tracking-widest text-white/45">Add source</h2>
              </div>
              <input className="field" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              <input className="field" placeholder="slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required />
              <input className="field" placeholder="https://api.example.com" value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} required />
              <input className="field" placeholder="/wefeed-h5api-bff" value={form.apiPrefix} onChange={(e) => setForm({ ...form, apiPrefix: e.target.value })} />
              <button type="submit" className="btn btn-primary sm:col-span-2">
                Create source
              </button>
            </form>
          </Panel>
        </div>
      )}
    </div>
  );
}
