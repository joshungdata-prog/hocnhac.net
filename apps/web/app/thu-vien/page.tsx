import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { canOpenLibrary, currentLibraryUser } from "@/lib/library/access";
import MediaLibrary from "@/components/library/MediaLibrary";

export const metadata: Metadata = { title: "Thư viện tài nguyên · Học Nhạc" };
export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const u = await currentLibraryUser();
  if (!u) redirect("/dang-nhap");
  if (!canOpenLibrary(u)) {
    return (
      <main>
        <div className="card narrow">
          <h1>Thư viện dành cho giáo viên</h1>
          <p className="muted">Học viên dùng tài nguyên qua bài học được mở. Vào mục Bài học để học.</p>
        </div>
      </main>
    );
  }
  return <MediaLibrary role={u.role} />;
}
