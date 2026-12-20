"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Play, Star } from "lucide-react";
import type { Card } from "@/lib/catalog";

export function Hero({ items }: { items: Card[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (items.length <= 1 || paused) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % items.length), 7000);
    return () => clearInterval(timer);
  }, [items.length, paused]);

  if (!items.length) return null;
  const active = items[index % items.length];

  return (
    <section
      className="relative mb-12 overflow-hidden rounded-3xl border border-white/10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative aspect-[16/9] w-full sm:aspect-[21/8]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={active.slug}
          src={active.posterUrl ?? "/placeholder-poster.svg"}
          alt=""
          className="absolute inset-0 h-full w-full animate-fadeUp object-cover object-top opacity-70"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07070a] via-[#07070a]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07070a] via-transparent to-transparent" />

        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-10 lg:p-14">
          <div className="max-w-2xl">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="chip !border-gold-500/40 !text-gold-400">Featured</span>
              {active.year ? <span className="chip">{active.year}</span> : null}
              {active.isAdult ? <span className="badge badge-red">18+</span> : null}
              {active.rating ? (
                <span className="flex items-center gap-1 text-[12px] font-semibold text-gold-400">
                  <Star className="h-3.5 w-3.5 fill-current" /> {active.rating.toFixed(1)}
                </span>
              ) : null}
            </div>

            <h1 className="text-2xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              {active.name}
            </h1>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={`/watch/${active.slug}`} className="btn btn-primary !px-6 !py-3">
                <Play className="h-4 w-4 fill-current" /> Watch now
              </Link>
              <Link href={`/title/${active.slug}`} className="btn btn-ghost !px-6 !py-3">
                More info
              </Link>
            </div>
          </div>
        </div>
      </div>

      {items.length > 1 ? (
        <>
          <button
            type="button"
            aria-label="Previous"
            onClick={() => setIndex((i) => (i - 1 + items.length) % items.length)}
            className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/50 backdrop-blur transition hover:bg-black/80 sm:grid"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={() => setIndex((i) => (i + 1) % items.length)}
            className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/50 backdrop-blur transition hover:bg-black/80 sm:grid"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="absolute bottom-4 right-5 flex gap-1.5 sm:bottom-6 sm:right-8">
            {items.map((item, i) => (
              <button
                key={item.slug}
                type="button"
                aria-label={`Slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? "w-6 bg-gold-400" : "w-1.5 bg-white/30 hover:bg-white/60"
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
