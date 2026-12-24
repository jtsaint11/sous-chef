import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sous Chef",
    short_name: "Sous Chef",
    theme_color: "#FAF9F6",
    background_color: "#FAF9F6",
    display: "standalone",
    icons: [
      { src: "/icon-192.png?v=hat41", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png?v=hat41", sizes: "512x512", type: "image/png" },
    ],
  };
}
