"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { ErrorNote, PageHeader, Panel } from "@/components/admin/ui";

type Episode = { id: string; number: number; name: string | null };
type Season = { id: string; number: number; name: string | null; episodes: Episode[] };
type Title = {
  id: string;
  name: string;
  slug: string;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  year: number | null;
  rating: number | null;
  status: string;
  isAdult: boolean;
  seasons: Season[];
  genres: { id: string; name: string }[];
};

export default function EditTitlePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [title, setTitle] = useState<Title | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      setTitle(await api<Title>(`/api/admin/titles/${params.id}`));
    } catch (err) {
      setError((err as Error).message);
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!title) return;
    try {
      await api(`/api/admin/titles/${title.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: title.name,
          overview: title.overview,
          posterUrl: title.posterUrl,
          backdropUrl: title.backdropUrl,
          year: title.year,
          rating: title.rating,
          status: title.status,
          isAdult: title.isAdult
        })
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove() {
    if (!title || !window.confirm(`Delete “${title.name}” permanently?`)) return;
    try {
      await api(`/api/admin/titles/${title.id}`, { method: "DELETE" });
      router.push("/admin/titles");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!title) {
    return (
      <div>
        <PageHeader title="Edit title" />
        <ErrorNote message={error} />
        <div className="skeleton h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={title.name} subtitle={`/title/${title.slug}`} action={<button type="button" className="btn btn-danger !py-2 !text-xs" onClick={() => void remove()}>Delete</button>} />
      <ErrorNote message={error} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel>
          <form onSubmit={save} className="space-y-4 p-5">
            <div>
              <label htmlFor="name" className="label">Name</label>
              <input id="name" className="field" value={title.name} onChange={(e) => setTitle({ ...title, name: e.target.value })} />
            </div>

            <div>
              <label htmlFor="overview" className="label">Overview</label>
              <textarea id="overview" rows={5} className="field resize-y" value={title.overview ?? ""} onChange={(e) => setTitle({ ...title, overview: e.target.value })} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="posterUrl" className="label">Poster URL</label>
                <input id="posterUrl" className="field" value={title.posterUrl ?? ""} onChange={(e) => setTitle({ ...title, posterUrl: e.target.value })} />
              </div>
              <div>
                <label htmlFor="backdropUrl" className="label">Backdrop URL</label>
                <input id="backdropUrl" className="field" value={title.backdropUrl ?? ""} onChange={(e) => setTitle({ ...title, backdropUrl: e.target.value })} />
              </div>
              <div>
                <label htmlFor="year" className="label">Year</label>
                <input id="year" type="number" className="field" value={title.year ?? ""} onChange={(e) => setTitle({ ...title, year: e.target.value ? Number(e.target.value) : null })} />
              </div>
              <div>
                <label htmlFor="rating" className="label">Rating</label>
                <input id="rating" type="number" step="0.1" className="field" value={title.rating ?? ""} onChange={(e) => setTitle({ ...title, rating: e.target.value ? Number(e.target.value) : null })} />
              </div>
              <div>
                <label htmlFor="status" className="label">Status</label>
                <select id="status" className="field" value={title.status} onChange={(e) => setTitle({ ...title, status: e.target.value })}>
                  <option value="PUBLISHED">Published</option>
                  <option value="DRAFT">Draft</option>
                  <option value="HIDDEN">Hidden</option>
                </select>
              </div>
              <label className="mt-6 flex items-center gap-2 text-[12px] text-white/60">
                <input type="checkbox" checked={title.isAdult} onChange={(e) => setTitle({ ...title, isAdult: e.target.checked })} />
                Adult (18+)
              </label>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button type="submit" className="btn btn-primary">Save changes</button>
              {saved ? <span className="text-[12px] text-emerald-400">Saved ✓</span> : null}
            </div>
          </form>
        </Panel>

        <Panel>
          <div className="border-b border-white/8 px-4 py-3">
            <h2 className="text-[12px] font-bold uppercase tracking-widest text-white/45">Seasons</h2>
          </div>
          <ul className="divide-y divide-white/5">
            {title.seasons.map((season) => (
              <li key={season.id} className="px-4 py-3">
                <p className="text-[12.5px] font-semibold">
                  {season.number === 0 ? "Movie" : `Season ${season.number}`}
                </p>
                <p className="mt-0.5 text-[11px] text-white/35">{season.episodes.length} episodes</p>
              </li>
            ))}
            {title.seasons.length === 0 ? (
              <li className="px-4 py-8 text-center text-[12px] text-white/30">Not synced yet.</li>
            ) : null}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
