import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Plotosaurus",
    short_name: "Plotosaurus",
    description: "Plan a date in San Diego. Get three plans with real places and booking links.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F0F3",
    theme_color: "#F8F0F3",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
