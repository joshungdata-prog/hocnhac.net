import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Học Nhạc",
  description: "Học nhạc trực tuyến: piano, trống, kèn, xướng âm, band.",
  robots: { index: false, follow: false }, // bản V11 đang dựng: chưa cho Google index
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
