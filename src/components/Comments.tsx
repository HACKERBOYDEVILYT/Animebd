"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { MessageSquare, Send } from "lucide-react";

type CommentRow = {
  id: string;
  body: string;
  createdAt: string;
  user: { name: string | null; image: string | null };
  replies?: CommentRow[];
};

export function Comments({ slug, enabled }: { slug: string; enabled: boolean }) {
  const { data: session } = useSession();
  const [items, setItems] = useState<CommentRow[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const res = await fetch(`/api/comments?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
      if (!res.ok) return;
      const payload = (await res.json()) as { data?: CommentRow[] };
      setItems(payload.data ?? []);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!session?.user) return;
    if (body.trim().length < 2) {
      setError("Write at least 2 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, body: body.trim() })
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Could not post comment");
      }
      setBody("");
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) return null;

  return (
    <section className="mt-10">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-white/50">
        <MessageSquare className="h-4 w-4" /> Comments ({items.length})
      </h2>

      {session?.user ? (
        <form onSubmit={submit} className="mb-6">
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Share your thoughts (spoilers welcome — be kind)…"
            className="field resize-none"
          />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[11px] text-white/30">{body.length}/2000</span>
            <button type="submit" disabled={busy} className="btn btn-primary !py-2 !text-xs">
              <Send className="h-3.5 w-3.5" /> Post
            </button>
          </div>
          {error ? <p className="mt-2 text-[12px] text-blood-500">{error}</p> : null}
        </form>
      ) : (
        <div className="mb-6 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[13px] text-white/50">
          <Link href="/login" className="font-semibold text-gold-400 hover:underline">
            Sign in
          </Link>{" "}
          to join the discussion.
        </div>
      )}

      <ul className="space-y-4">
        {items.map((comment) => (
          <li key={comment.id} className="rounded-xl border border-white/8 bg-white/[0.02] p-4">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-[11px] font-bold text-[#17120a]">
                {(comment.user.name ?? "U").slice(0, 1).toUpperCase()}
              </span>
              <span className="text-[12px] font-semibold">{comment.user.name ?? "User"}</span>
              <span className="text-[11px] text-white/30">
                {new Date(comment.createdAt).toLocaleDateString()}
              </span>
            </div>
            <p className="whitespace-pre-line text-[13px] leading-relaxed text-white/75">{comment.body}</p>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-[12px] text-white/35">
            No comments yet. Be the first.
          </li>
        ) : null}
      </ul>
    </section>
  );
}
