import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { octavePlan, voiceArticulation, voiceDescriptor, type ReadNote } from "../src/read-music";

// Chạy read-music.js của bản cũ để so kết quả.
const win: Record<string, unknown> = {};
runInNewContext(readFileSync(new URL("../../../legacy/v10.14f/lesson-modules/brass/read-music.js", import.meta.url), "utf8"), { window: win });
const legacy = win.TNMBrassReadMusic as { descriptor: (n: object, shift?: number) => object | null; articulation: (e: object, d: number, r: number) => string };
const toLegacy = (n: ReadNote) => ({ syllable: n.step ?? "", written: n.written, midi: n.midi, originalClef: n.clef, part: n.part, len: n.len });

describe("Đọc nhạc", () => {
  it("chọn chữ, giọng, quãng và mẫu giống bản cũ", () => {
    const steps = ["C", "D", "E", "F", "G", "A", "B"];
    for (const clef of ["G", "F"]) {
      for (let midi = 30; midi <= 96; midi++) {
        for (const shift of [-12, 0, 12]) {
          const step = steps[midi % 7];
          const n: ReadNote = { part: 0, step, written: midi + 2, midi, clef };
          expect(voiceDescriptor(n, shift)).toEqual(legacy.descriptor(toLegacy(n), shift));
        }
      }
    }
    // Không có bậc viết: chữ lấy theo cao độ nốt viết.
    const n: ReadNote = { part: 0, step: null, written: 61, midi: 59, clef: "G" };
    expect(voiceDescriptor(n).word).toBe("do");
  });

  it("dịch quãng tám cho cả bè vào tầm giọng", () => {
    const tuba: ReadNote[] = [34, 39, 41, 46].map((midi) => ({ part: 1, step: "B", written: midi, midi, clef: "F", len: 2 }));
    expect(octavePlan(tuba, "male")).toBe(12);
    const tpt: ReadNote[] = [70, 72, 74, 77].map((midi) => ({ part: 0, step: "C", written: midi + 2, midi, clef: "G", len: 1 }));
    expect(octavePlan(tpt, "female")).toBe(0);
  });

  it("nốt ngắn dùng mẫu bật nhanh", () => {
    const e = { normal: { vowelAt: 0.147 }, fast: { vowelAt: 0.081 }, rapid: { vowelAt: 0.035 } };
    for (const [d, r] of [[0.5, 1], [0.2, 1], [0.1, 1], [0.2, 0.7], [0.3, 1.4]] as const) expect(voiceArticulation(e, d, r)).toBe(legacy.articulation(e, d, r));
  });
});
