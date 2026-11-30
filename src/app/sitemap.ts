import type { MetadataRoute } from "next";
import { ROTATIONS, STATION_CONFIG } from "../../config/station.ts";
import { loadCatalog } from "../lib/catalog.ts";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = STATION_CONFIG.siteUrl.replace(/\/$/, "");
  const { songs } = loadCatalog();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: `${baseUrl}/songs`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  const playlistRoutes: MetadataRoute.Sitemap = ROTATIONS.map((rot) => ({
    url: `${baseUrl}/playlists/${rot.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const songRoutes: MetadataRoute.Sitemap = songs.map((song) => ({
    url: `${baseUrl}/songs/${song.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...playlistRoutes, ...songRoutes];
}
