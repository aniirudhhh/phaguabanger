import type { MetadataRoute } from "next";
import { STATION_CONFIG } from "../../config/station.ts";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = STATION_CONFIG.siteUrl.replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
