import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ESLC | Presensi Siswa",
  description: "Sistem presensi QR Code English as Second Language Course"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
