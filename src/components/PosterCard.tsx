"use client";

import Link from "next/link";
import type { Card } from "@/lib/catalog";

export function PosterCard({ item, showPlay = true }: { item: Card; showPlay?: boolean }) {
  return (
    <Link href={`/title/${item.slug}`} className="group block" prefetch={false}>
      <div className="poster">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.posterUrl ?? "/placeholder-poster.svg"}
          alt={item.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(event) => {
            event.currentTarget.src = "/placeholder-poster.svg";
          }}
        />
        {item.rating ? (
          <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-gold-400 backdrop-blur">
            ★ {item.rating.toFixed(1)}
          </span>
        ) : null}
        {item.isAdult ? (
          <span className="absolute right-2 top-2 rounded-md bg-blood-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
            18+
          </span>
        ) : null}
        {showPlay ? (
          <span className="absolute inset-x-0 bottom-3 flex justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gold-400 text-[#17120a] shadow-lg">
              <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden>
                <path d="M8 5v14l11-7L8 5z" />
              </svg>
            </span>
          </span>
        ) : null}
      </div>
      <div className="mt-2 px-0.5">
        <p className="line-clamp-1 text-[13px] font-semibold text-white/90 transition group-hover:text-gold-400">
          {item.name}
        </p>
        <p className="mt-0.5 text-[11px] text-white/35">
          {[item.year, item.type === "SERIES" ? "Series" : item.type === "MOVIE" ? "Movie" : item.type === "ANIME" ? "Anime" : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </Link>
  );
}
