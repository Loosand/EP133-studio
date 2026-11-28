import type { MetadataRoute } from "next";
import { SITE_URL } from "./robots";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: new Date("2026-11-28"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/studio`,
      lastModified: new Date("2026-11-28"),
      changeFrequency: "weekly",
      priority: 0.95,
    },
  ];
}
