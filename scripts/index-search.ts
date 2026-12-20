import { prisma } from "../src/lib/prisma";
import { indexTitles } from "../src/lib/meili";

async function main() {
  const titles = await prisma.title.findMany({
    where: { status: "PUBLISHED" },
    include: { genres: { select: { name: true } } }
  });

  await indexTitles(
    titles.map((title) => ({
      id: title.id,
      name: title.name,
      originalName: title.originalName ?? "",
      overview: title.overview ?? "",
      year: title.year,
      rating: title.rating,
      posterUrl: title.posterUrl ?? "",
      slug: title.slug,
      isAdult: title.isAdult,
      genres: title.genres.map((genre) => genre.name),
      type: title.type,
      popularity: title.rating ?? 0
    }))
  );

  console.log(`[search] indexed ${titles.length} titles`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
