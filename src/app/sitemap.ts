import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://passataapp.com", changeFrequency: "daily", priority: 1 },
    { url: "https://passataapp.com/explore", changeFrequency: "daily", priority: 0.8 },
    { url: "https://passataapp.com/privacy", changeFrequency: "yearly", priority: 0.3 },
    { url: "https://passataapp.com/terms", changeFrequency: "yearly", priority: 0.3 },
    { url: "https://passataapp.com/claim", changeFrequency: "yearly", priority: 0.3 },
  ];
}
