import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/watch/"] },
      { userAgent: "*", disallow: "/18plus" }
    ],
    sitemap: `${env.APP_URL}/sitemap.xml`
  };
}
