import type { Metadata } from "next";
import Tuner from "@/components/tools/Tuner";

export const metadata: Metadata = { title: "Lên dây (Tuner) · Học Nhạc", description: "Tuner trực tuyến cho guitar, ukulele, violin, bass và giọng hát." };

export default function Page() {
  return (
    <>
      <h1>Lên dây (Tuner)</h1>
      <Tuner />
    </>
  );
}
