import Link from "next/link";
import { Play } from "lucide-react";

type EpisodeItem = {
  id: string;
  number: number;
  name: string | null;
  duration: number | null;
};

type SeasonItem = {
  id: string;
  number: number;
  name: string | null;
  episodes: EpisodeItem[];
};

export function EpisodeList({
  slug,
  seasons,
  activeSeason,
  activeEpisode
}: {
  slug: string;
  seasons: SeasonItem[];
  activeSeason: number;
  activeEpisode?: number;
}) {
  if (!seasons.length) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-xs text-white/40">
        No episodes indexed yet.
      </div>
    );
  }

  const season = seasons.find((item) => item.number === activeSeason) ?? seasons[0];

  return (
    <div>
      {seasons.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {seasons.map((item) => (
            <Link
              key={item.id}
              href={`/title/${slug}?season=${item.number}`}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${
                item.number === season.number
                  ? "bg-gold-400 text-[#17120a]"
                  : "border border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
              }`}
            >
              {item.number === 0 ? "Movie" : `S${item.number}`}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="grid max-h-[420px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-2">
        {season.episodes.map((item) => {
          const active = item.number === activeEpisode;
          return (
            <Link
              key={item.id}
              href={`/watch/${slug}?season=${season.number}&episode=${item.number}`}
              className={`group flex items-center gap-2 rounded-lg border px-3 py-2.5 text-[12px] transition ${
                active
                  ? "border-gold-500/60 bg-gold-500/10 text-gold-400"
                  : "border-white/8 bg-white/[0.03] text-white/70 hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
              }`}
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white/8 text-[10px] font-bold group-hover:bg-gold-400 group-hover:text-[#17120a]">
                <Play className="h-3 w-3 fill-current" />
              </span>
              <span className="truncate">
                {season.number === 0 ? "Play" : `E${item.number}`}
                {item.name ? ` · ${item.name}` : ""}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
