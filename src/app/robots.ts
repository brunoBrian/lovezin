import type { MetadataRoute } from "next";

const APP_URL = process.env.APP_URL?.trim() || "https://recordarme.com.br";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin", "/editar/", "/criar/", "/h/", "/q/"],
      },
    ],
    sitemap: `${APP_URL}/sitemap.xml`,
  };
}
