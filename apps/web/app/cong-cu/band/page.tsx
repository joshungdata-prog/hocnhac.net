import type { Metadata } from "next";
import BandStudio from "@/components/lesson/band/BandStudio";

export const metadata: Metadata = { title: "Band Studio · Học Nhạc", description: "Tự tạo backing track: trống, bass, hợp âm theo vòng hợp âm, đổi tempo, tông và xuất WAV." };

export default function Page() {
  return (
    <>
      <h1>Band Studio</h1>
      <p className="muted">Gõ vòng hợp âm, chọn cấu trúc bài và phong cách, rồi bấm Phát để có ban nhạc đệm. Muốn luyện theo một bài có bản nhạc, mở phần Band Studio trong bài học.</p>
      <BandStudio lessonId="cong-cu" title="Backing" tempo={90} xmlUrl={null} beatUrl={null} vocalUrl={null} offsets={null} staff={false} />
    </>
  );
}
