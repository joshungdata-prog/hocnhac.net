import type { Metadata } from "next";
import VirtualPiano from "@/components/tools/VirtualPiano";

export const metadata: Metadata = { title: "Piano ảo · Học Nhạc", description: "Đàn piano trên trình duyệt với âm thanh piano thật." };

export default function Page() {
  return (
    <>
      <h1>Piano ảo</h1>
      <VirtualPiano />
    </>
  );
}
