import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Card } from "@/lib/catalog";
import { PosterCard } from "./PosterCard";

export function SectionRow({
  title,
  items,
  href,
  subtitle
}: {
  title: string;
  items: Card[];
  href?: string;
  subtitle?: string;
}) {
  if (!items.length) return null;

  return (
    <section className="mb-12">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">{title}</h2>
          {subtitle ? <p className="mt-1 text-[12px] text-white/40">{subtitle}</p> : null}
        </div>
        {href ? (
          <Link href={href} className="flex items-center gap-1 text-[12px] font-semibold text-gold-400 hover:text-gold-500">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>
      <div className="rail">
        {items.map((item) => (
          <PosterCard key={`${title}-${item.slug}`} item={item} />
        ))}
      </div>
    </section>
  );
}
