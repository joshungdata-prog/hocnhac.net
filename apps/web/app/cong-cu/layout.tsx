import Link from "next/link";
import { TOOLS } from "./tools";

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="wide tools-page">
      <nav className="tool-nav" aria-label="Công cụ">
        <Link href="/cong-cu">Công cụ miễn phí</Link>
        {TOOLS.map((t) => <Link key={t.slug} href={`/cong-cu/${t.slug}`}>{t.name}</Link>)}
      </nav>
      {children}
    </main>
  );
}
