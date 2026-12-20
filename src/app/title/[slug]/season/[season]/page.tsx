import { notFound, redirect } from "next/navigation";
import { getTitleBySlug } from "@/lib/catalog";
import { clampInt } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function SeasonRedirect({
  params,
  searchParams
}: {
  params: Promise<{ slug: string; season: string }>;
  searchParams: Promise<{ episode?: string }>;
}) {
  const { slug, season } = await params;
  const { episode } = await searchParams;

  const title = await getTitleBySlug(slug);
  if (!title) notFound();

  const seasonNumber = clampInt(season, 0, 999, 0);
  const target = title.seasons.find((item) => item.number === seasonNumber) ?? title.seasons[0];
  if (!target) redirect(`/title/${slug}`);

  const episodeNumber = clampInt(episode, 0, 9999, target.episodes[0]?.number ?? 0);
  redirect(`/watch/${slug}?season=${target.number}&episode=${episodeNumber}`);
}
