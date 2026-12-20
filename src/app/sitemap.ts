import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.APP_URL.replace(/\/$/, "");
  const staticRoutes: MetadataRoute.Sitemap = ["", "/latest", "/genres", "/search"].map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: path === "" ? 1 : 0.8
  }));

  try {
    const titles = await prisma.title.findMany({
      where: { status: "PUBLISHED", isAdult: false },
      select: { slug: true, updatedAt: true },
      take: 5000,
      orderBy: { updatedAt: "desc" }
    });

    return [
      ...staticRoutes,
      ...titles.map((title) => ({
        url: `${base}/title/${title.slug}`,
        lastModified: title.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6
      }))
    ];
  } catch {
    return staticRoutes;
  }
}
