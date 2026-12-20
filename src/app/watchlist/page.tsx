import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PosterGrid } from "@/components/PosterGrid";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Card } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My watchlist" };

export default async function WatchlistPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/watchlist");

  const rows = await prisma.watchlist.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: { title: true }
  });

  const items: Card[] = rows.map((row) => ({
    slug: row.title.slug,
    name: row.title.name,
    posterUrl: row.title.posterUrl,
    year: row.title.year,
    rating: row.title.rating,
    type: row.title.type,
    isAdult: row.title.isAdult,
    quality: null,
    episodeCount: null
  }));

  return (
    <div className="container-page py-8">
      <header className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-500">Saved</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">My watchlist</h1>
          <p className="mt-1 text-[12px] text-white/40">{items.length} titles</p>
        </div>
        <Link href="/latest" className="btn btn-ghost !py-2 !text-xs">
          Find more
        </Link>
      </header>

      <PosterGrid
        items={items}
        empty="Your watchlist is empty — tap Watchlist on any title to save it."
      />
    </div>
  );
}
