import type { Metadata } from "next";
import Metronome from "@/components/tools/Metronome";

export const metadata: Metadata = { title: "Metronome · Học Nhạc", description: "Máy đánh nhịp trực tuyến miễn phí." };

export default function Page() {
  return (
    <>
      <h1>Metronome</h1>
      <Metronome />
    </>
  );
}
