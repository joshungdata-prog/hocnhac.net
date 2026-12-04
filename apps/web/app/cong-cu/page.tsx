import Link from "next/link";
import type { Metadata } from "next";
import { TOOLS } from "./tools";

export const metadata: Metadata = { title: "Công cụ âm nhạc miễn phí · Học Nhạc" };

export default function ToolsHome() {
  return (
    <>
      <h1>Công cụ âm nhạc miễn phí</h1>
      <p className="muted">Dùng ngay trên trình duyệt, không cần đăng nhập. Chạy được trên điện thoại.</p>
      <div className="tool-cards">
        {TOOLS.map((t) => (
          <Link key={t.slug} href={`/cong-cu/${t.slug}`} className="card tool-card">
            <strong>{t.name}</strong>
            <span className="muted small">{t.desc}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
