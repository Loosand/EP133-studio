import type { MetadataRoute } from "next";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ep133-studio.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    host: SITE_URL,
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
