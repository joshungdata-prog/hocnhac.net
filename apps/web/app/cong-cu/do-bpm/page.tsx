import type { Metadata } from "next";
import TapTempo from "@/components/tools/TapTempo";

export const metadata: Metadata = { title: "Đo BPM · Học Nhạc", description: "Gõ theo nhạc để đo tốc độ bài hát." };

export default function Page() {
  return (
    <>
      <h1>Đo BPM</h1>
      <TapTempo />
    </>
  );
}
