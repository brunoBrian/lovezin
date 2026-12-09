import type { MetadataRoute } from "next";
import { OCCASION_IDS } from "@/occasions";

const APP_URL = process.env.APP_URL?.trim() || "https://recordarme.com.br";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: APP_URL, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${APP_URL}/termos`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    { url: `${APP_URL}/privacidade`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
  ];

  const examplePages: MetadataRoute.Sitemap = OCCASION_IDS.map((id) => ({
    url: `${APP_URL}/exemplo/${id}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...examplePages];
}
