/**
 * Dữ liệu cho chế độ Timeline "Khuông nhạc": mỗi khuông (bè × khuông) là một dải,
 * mỗi nốt viết trên bản nhạc (kể cả nốt nối dây và dấu lặng) thành một sự kiện có thời điểm phát,
 * vị trí trên khuông, kiểu nốt, dấu hóa, đuôi và dấu nối đuôi. Không vẽ gì ở đây để kiểm thử được.
 */
import { PPQ, type Clef, type Note, type Score, type Timeline } from "./types";

const STEP_INDEX: Record<string, number> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const STEP_PC = [0, 2, 4, 5, 7, 9, 11];
const STEP_NAMES = ["C", "D", "E", "F", "G", "A", "B"];

/**
 * Vị trí trên khuông tính bằng nửa khoảng, 0 = dòng kẻ dưới cùng, 8 = dòng trên cùng.
 * Khóa Sol: Mi4 = 0; khóa Fa: Sol2 = 0; khóa Đô dòng 3: Fa3 = 0.
 */
export function staffPosition(step: string, octave: number, clef: Clef): number {
  const d = octave * 7 + (STEP_INDEX[step] ?? 0);
  const sign = clef.sign === "F" ? "F" : clef.sign === "C" ? "C" : "G";
  const ref = (sign === "F" ? 3 * 7 + 3 : sign === "C" ? 4 * 7 : 4 * 7 + 4) + 7 * (clef.octaveChange || 0);
  return d - ref + (clef.line - 1) * 2;
}

/** Bậc và quãng tám của một số MIDI (đọc theo dấu thăng), khi file không ghi vị trí viết. */
export function midiToStep(midi: number): { step: string; octave: number } {
  const pc = ((midi % 12) + 12) % 12;
  let i = STEP_PC.length - 1;
  while (STEP_PC[i] > pc) i--;
  return { step: STEP_NAMES[i], octave: Math.floor(midi / 12) - 1 };
}

/** Số dấu nối đuôi (cờ) theo kiểu nốt: móc đơn 1, móc kép 2… */
export function flagCount(type: string | null): number {
  switch (type) {
    case "eighth": return 1;
    case "16th": return 2;
    case "32nd": return 3;
    case "64th": return 4;
    case "128th": return 5;
    default: return 0;
  }
}

/** Kiểu nốt suy ra từ trường độ khi file không ghi <type>. */
export function typeFromTicks(ticks: number): string {
  const q = ticks / PPQ;
  if (q >= 4) return "whole";
  if (q >= 2) return "half";
  if (q >= 1) return "quarter";
  if (q >= 0.5) return "eighth";
  if (q >= 0.25) return "16th";
  return "32nd";
}

export interface StaffTrack {
  part: number;
  staff: number;
  /** Tên hiển thị: tên bè, kèm tay phải/trái với bè hai khuông. */
  label: string;
}

export interface StaffEvent {
  noteId: number;
  track: number;
  voice: string;
  /** Mã nhóm hợp âm: các nốt cùng khuông, cùng bè, cùng thời điểm dùng chung đuôi. */
  chord: string;
  playTick: number;
  /** Trường độ viết của chính nốt này (không cộng dây nối). */
  durationTicks: number;
  rest: boolean;
  grace: boolean;
  /** Vị trí trên khuông (nửa khoảng, 0 = dòng dưới cùng). */
  pos: number;
  type: string;
  dots: number;
  accidental: string | null;
  stem: "up" | "down" | null;
  beam: string | null;
  tieStop: boolean;
  /** Kiểu đầu nốt của bản trống (x, circle-x…), null là đầu nốt thường. */
  notehead?: string | null;
  clef: Clef;
  keyFifths: number;
  occurrenceId: string;
}

export interface StaffModel {
  tracks: StaffTrack[];
  /** Theo playTick tăng dần. */
  events: StaffEvent[];
}

export function buildStaffModel(score: Score, tl: Timeline): StaffModel {
  // Mọi khuông có nốt hoặc dấu lặng đều hiện, giữ đúng tổng phổ.
  const used = new Set<string>();
  for (const n of score.notes) used.add(`${n.part}:${n.staff}`);
  const tracks: StaffTrack[] = [];
  const trackOf = new Map<string, number>();
  score.parts.forEach((p, pi) => {
    for (let s = 0; s < Math.max(1, p.staves); s++) {
      const key = `${pi}:${s}`;
      if (!used.has(key)) continue;
      const name = p.name || `Bè ${pi + 1}`;
      const label = p.staves === 2 ? `${name} · ${s === 0 ? "tay phải" : "tay trái"}` : p.staves > 2 ? `${name} · khuông ${s + 1}` : name;
      trackOf.set(key, tracks.length);
      tracks.push({ part: pi, staff: s, label });
    }
  });

  const byMeasure = new Map<number, Note[]>();
  for (const n of score.notes) {
    const arr = byMeasure.get(n.measure);
    if (arr) arr.push(n);
    else byMeasure.set(n.measure, [n]);
  }

  const events: StaffEvent[] = [];
  for (const occ of tl.occurrences) {
    const m = score.measures[occ.measure];
    if (!m) continue;
    const offset = occ.playTick - m.startTick;
    for (const n of byMeasure.get(occ.measure) ?? []) {
      const track = trackOf.get(`${n.part}:${n.staff}`);
      if (track === undefined) continue;
      let step = n.step;
      let octave = n.octave;
      if ((step === null || octave === null) && n.midi !== null) ({ step, octave } = midiToStep(n.midi));
      // Dấu lặng không ghi vị trí: giữa khuông (dòng 3).
      const pos = step !== null && octave !== null ? staffPosition(step, octave, n.clef) : 4;
      const playTick = n.tick + offset - (n.grace ? PPQ / 16 : 0);
      events.push({
        noteId: n.id, track, voice: n.voice, chord: `${track}:${n.voice}:${playTick}`, playTick,
        durationTicks: n.grace ? PPQ / 16 : n.durationTicks, rest: n.rest || (n.midi === null && step === null), grace: n.grace, pos,
        type: n.noteType ?? typeFromTicks(n.durationTicks), dots: n.dots, accidental: n.accidental, stem: n.stem, beam: n.beam,
        tieStop: n.tieStop, notehead: n.notehead ?? null, clef: n.clef, keyFifths: n.keyFifths, occurrenceId: occ.occurrenceId,
      });
    }
  }
  events.sort((a, b) => a.playTick - b.playTick || a.track - b.track || a.pos - b.pos);
  return { tracks, events };
}

/** Vị trí các dấu hóa của hóa biểu trên khuông (nửa khoảng), theo khóa. */
export function keySignaturePositions(fifths: number, clef: Clef): number[] {
  if (!fifths) return [];
  // Thứ tự dấu thăng: Fa Đô Sol Rê La Mi Si; giáng: Si Mi La Rê Sol Đô Fa (vị trí in quen thuộc ở khóa Sol).
  const sharps: [string, number][] = [["F", 5], ["C", 5], ["G", 5], ["D", 5], ["A", 4], ["E", 5], ["B", 4]];
  const flats: [string, number][] = [["B", 4], ["E", 5], ["A", 4], ["D", 5], ["G", 4], ["C", 5], ["F", 4]];
  const list = (fifths > 0 ? sharps : flats).slice(0, Math.min(7, Math.abs(fifths)));
  const treble: Clef = { sign: "G", line: 2, octaveChange: 0 };
  // Giữ hình dáng quen thuộc, dời cả nhóm theo khóa: khóa Fa thấp hơn hai nửa khoảng, khóa Đô dòng 3 thấp hơn một.
  let delta = (((staffPosition("E", 4, clef) - staffPosition("E", 4, treble)) % 7) + 7) % 7;
  if (delta > 3) delta -= 7;
  return list.map(([s, o]) => staffPosition(s, o, treble) + delta);
}
