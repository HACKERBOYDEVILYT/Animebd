"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useSession } from "next-auth/react";

export function WatchlistButton({ slug, initial = false }: { slug: string; initial?: boolean }) {
  const { data: session } = useSession();
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);

  useEffect(() => setSaved(initial), [initial]);

  async function toggle() {
    if (!session?.user) {
      router.push("/login");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(saved ? `/api/watchlist?slug=${encodeURIComponent(slug)}` : "/api/watchlist", {
        method: saved ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: saved ? undefined : JSON.stringify({ slug })
      });
      if (res.ok) {
        setSaved(!saved);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={() => void toggle()} disabled={busy} className="btn btn-ghost">
      {saved ? <BookmarkCheck className="h-4 w-4 text-gold-400" /> : <Bookmark className="h-4 w-4" />}
      {saved ? "In watchlist" : "Watchlist"}
    </button>
  );
}
