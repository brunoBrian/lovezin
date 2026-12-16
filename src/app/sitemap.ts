import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { OCCASION_IDS } from "@/occasions";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/termos`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/privacidade`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
  ];

  const occasionLandingPages: MetadataRoute.Sitemap = OCCASION_IDS.map((id) => ({
    url: `${SITE_URL}/presente/${id}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  const examplePages: MetadataRoute.Sitemap = OCCASION_IDS.map((id) => ({
    url: `${SITE_URL}/exemplo/${id}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...occasionLandingPages, ...examplePages];
}
