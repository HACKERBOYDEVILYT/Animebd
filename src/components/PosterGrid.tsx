import type { Card } from "@/lib/catalog";
import { PosterCard } from "./PosterCard";

export function PosterGrid({ items, empty }: { items: Card[]; empty?: string }) {
  if (items.length === 0) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-20 text-center">
        <p className="text-sm text-white/50">{empty ?? "Nothing here yet."}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {items.map((item) => (
        <PosterCard key={item.slug} item={item} />
      ))}
    </div>
  );
}
