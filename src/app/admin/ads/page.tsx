"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Badge, ErrorNote, Loading, PageHeader, Panel, Table } from "@/components/admin/ui";

type Ad = {
  id: string;
  name: string;
  slot: string;
  html: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  enabled: boolean;
  weight: number;
};

const EMPTY = { name: "", slot: "header", html: "", imageUrl: "", linkUrl: "", enabled: true, weight: 1 };

export default function AdsPage() {
  const [rows, setRows] = useState<Ad[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await api<Ad[]>("/api/admin/ads"));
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

  async function create(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api("/api/admin/ads", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          html: form.html || null,
          imageUrl: form.imageUrl || null,
          linkUrl: form.linkUrl || null
        })
      });
      setForm({ ...EMPTY });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggle(ad: Ad) {
    try {
      await api("/api/admin/ads", { method: "PATCH", body: JSON.stringify({ id: ad.id, enabled: !ad.enabled }) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete ad?")) return;
    try {
      await api(`/api/admin/ads?id=${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <PageHeader title="Advertising" subtitle="Slots rendered on the public site." />
      <ErrorNote message={error} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel>
          {loading ? (
            <Loading />
          ) : (
            <Table head={["Name", "Slot", "Status", "Weight", "Action"]}>
              {rows.map((ad) => (
                <tr key={ad.id}>
                  <td className="text-[12.5px] font-medium">{ad.name}</td>
                  <td className="text-[11px] text-white/50">{ad.slot}</td>
                  <td>{ad.enabled ? <Badge tone="green">live</Badge> : <Badge tone="slate">off</Badge>}</td>
                  <td className="tabular-nums">{ad.weight}</td>
                  <td>
                    <div className="flex gap-1.5">
                      <button type="button" className="btn btn-ghost !py-1 !text-[10px]" onClick={() => void toggle(ad)}>
                        {ad.enabled ? "Pause" : "Resume"}
                      </button>
                      <button type="button" className="btn btn-danger !py-1 !text-[10px]" onClick={() => void remove(ad.id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[12px] text-white/35">
                    No ads configured.
                  </td>
                </tr>
              ) : null}
            </Table>
          )}
        </Panel>

        <Panel>
          <form onSubmit={create} className="space-y-3 p-4">
            <h2 className="text-[12px] font-bold uppercase tracking-widest text-white/45">New ad</h2>
            <input className="field" placeholder="Campaign name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <select className="field" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })}>
              {["header", "sidebar", "pre-roll", "footer"].map((slot) => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </select>
            <input className="field" placeholder="Image URL" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
            <input className="field" placeholder="Link URL" value={form.linkUrl} onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} />
            <textarea className="field resize-none" rows={3} placeholder="HTML (optional)" value={form.html} onChange={(e) => setForm({ ...form, html: e.target.value })} />
            <button type="submit" className="btn btn-primary w-full">Create ad</button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
