import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ESLC | Presensi Siswa",
  description: "Sistem presensi QR Code English as Second Language Course",
  applicationName: "ESLC Attendance",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ESLC Presensi"
  },
  icons: {
    icon: [
      { url: "/icons/eslc-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/eslc-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [{ url: "/icons/eslc-192.png", sizes: "192x192", type: "image/png" }]
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#102c68"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
