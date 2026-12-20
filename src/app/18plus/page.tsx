import type { Metadata } from "next";
import { cookies } from "next/headers";
import { PosterGrid } from "@/components/PosterGrid";
import { AdultGate } from "@/components/AdultGate";
import { prisma } from "@/lib/prisma";
import type { Card } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Adults only (18+)" };

export default async function AdultPage() {
  const store = await cookies();
  const allowed = store.get("ab_adult")?.value === "1";

  const rows = await prisma.title.findMany({
    where: { isAdult: true, status: "PUBLISHED" },
    orderBy: { updatedAt: "desc" },
    take: 60
  });

  const items: Card[] = rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    posterUrl: row.posterUrl,
    year: row.year,
    rating: row.rating,
    type: row.type,
    isAdult: row.isAdult,
    quality: null,
    episodeCount: null
  }));

  const content = (
    <div className="container-page py-8">
      <header className="mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blood-500">Restricted</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">18+ catalogue</h1>
        <p className="mt-1 text-[12px] text-white/40">{items.length} titles</p>
      </header>
      <PosterGrid items={items} empty="No adult titles indexed yet." />
    </div>
  );

  return allowed ? content : <AdultGate>{content}</AdultGate>;
}
