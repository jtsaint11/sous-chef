import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: "https://passataapp.com/sitemap.xml",
    host: "https://passataapp.com",
  };
}
