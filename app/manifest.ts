import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ESLC Attendance System",
    short_name: "ESLC Presensi",
    description: "Aplikasi presensi siswa English as Second Language Course.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f4f7fc",
    theme_color: "#102c68",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/eslc-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/eslc-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/eslc-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
