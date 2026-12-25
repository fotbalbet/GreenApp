import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GreenApp",
    short_name: "GreenApp",
    start_url: "/",
    display: "standalone",
    background_color: "#0c5c3a",
    theme_color: "#0c5c3a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
