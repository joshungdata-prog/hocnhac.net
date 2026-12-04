/**
 * Đọc nhạc: hát tên nốt (Đô Rê Mi…) bằng bộ giọng tổng hợp tiếng Việt thay cho tiếng nhạc cụ.
 * Cách chọn giọng nam/nữ, quãng tám và kiểu bật âm giữ đúng read-music.js (V9-36) của web cũ.
 */
import { PPQ, type Note } from "./types";

export type VoiceGender = "male" | "female";
export type VoiceWord = "do" | "re" | "mi" | "fa" | "sol" | "la" | "si";
export type VoiceSpeed = "normal" | "fast" | "rapid";

export const VOICE_RANGES: Record<VoiceGender, [number, number]> = { male: [43, 71], female: [55, 83] };
const BASES: Record<VoiceGender, number[]> = { male: [36, 48, 60], female: [48, 60, 72] };
const REGISTERS = ["low", "middle", "high"] as const;
const SYLLABLE: Record<string, VoiceWord> = { C: "do", D: "re", E: "mi", F: "fa", G: "sol", A: "la", B: "si" };
const NATURAL: Record<VoiceWord, number> = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };
const BY_PC: VoiceWord[] = ["do", "do", "re", "re", "mi", "fa", "fa", "sol", "sol", "la", "la", "si"];

/** Nốt cần đọc: bậc viết (chọn chữ), âm thực (chọn cao độ), khóa gốc (chọn giọng). */
export interface ReadNote {
  part: number;
  /** Bậc viết C…B, null nếu không có. */
  step: string | null;
  /** Nốt viết (MIDI). */
  written: number;
  /** Âm thực (MIDI). */
  midi: number;
  /** Khóa gốc của khuông: khóa Fa đọc giọng nam, còn lại giọng nữ. */
  clef: string;
  /** Độ dài (phách đen) để chọn quãng tám hợp giọng. */
  len?: number;
}

export interface VoiceDescriptor {
  word: VoiceWord;
  gender: VoiceGender;
  /** Cao độ sẽ hát (đã đưa vào tầm giọng). */
  target: number;
  /** Cao độ gốc của mẫu được dùng. */
  anchor: number;
  register: (typeof REGISTERS)[number];
  /** Tên bộ mẫu, ví dụ "female-middle". */
  key: string;
}

export const voiceGender = (n: Pick<ReadNote, "clef">): VoiceGender => (n.clef === "F" ? "male" : "female");

export function readNoteOf(n: Note, sounding: number): ReadNote {
  return { part: n.part, step: n.step, written: n.midi ?? sounding, midi: sounding, clef: n.clef.sign, len: n.durationTicks / PPQ };
}

/** Chữ, giọng và mẫu dùng cho một nốt (octaveShift theo octavePlan của bè). */
export function voiceDescriptor(n: ReadNote, octaveShift = 0): VoiceDescriptor {
  const gender = voiceGender(n);
  const [lo, hi] = VOICE_RANGES[gender];
  const word = (n.step && SYLLABLE[n.step]) || BY_PC[((Math.round(n.written) % 12) + 12) % 12];
  let target = n.midi + octaveShift;
  while (target < lo) target += 12;
  while (target > hi) target -= 12;
  const anchors = BASES[gender].map((b) => b + NATURAL[word]);
  const anchor = anchors.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
  const register = REGISTERS[anchors.indexOf(anchor)];
  return { word, gender, target, anchor, register, key: `${gender}-${register}` };
}

/** Dịch quãng tám (bội số 12) để cả bè nằm gọn nhất trong tầm giọng, nốt dài được tính nặng hơn. */
export function octavePlan(notes: ReadNote[], gender: VoiceGender): number {
  const [low, high] = VOICE_RANGES[gender];
  let best = 0, bestCost = Infinity;
  for (let shift = -60; shift <= 60; shift += 12) {
    let cost = Math.abs(shift) * 0.025;
    for (const n of notes) {
      const v = n.midi + shift;
      const delta = Math.max(0, low - v, v - high);
      cost += delta * delta * Math.max(0.1, Math.min(4, n.len || 1));
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = shift;
    }
  }
  return best;
}

/** Kiểu bật âm theo độ dài nốt (giây) và tốc độ phát mẫu: nốt ngắn dùng mẫu bật nhanh. */
export function voiceArticulation(entries: Record<VoiceSpeed, { vowelAt: number }>, duration: number, rate: number): VoiceSpeed {
  const order: VoiceSpeed[] = ["normal", "fast", "rapid"];
  let i = duration < 0.14 ? 2 : duration < 0.29 ? 1 : 0;
  while (i < 2 && entries[order[i]].vowelAt / rate > duration * 0.6) i++;
  return order[i];
}
