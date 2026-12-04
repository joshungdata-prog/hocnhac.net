/**
 * Bản trống MusicXML (viết lại từ module drum V9 của web cũ).
 * Mỗi nốt không cao độ được quy về một tiếng trống của bộ trống General MIDI; thứ tự phát (lặp, volta, D.S./Coda)
 * và tempo dùng chung timeline với trình phát piano.
 */
import { PPQ, type Note, type PlayNote, type Score, type Timeline } from "./types";
import { tickToSeconds } from "./timeline";

export type DrumKey =
  | "kick" | "kick2" | "sidestick" | "snare" | "handclap" | "snare2" | "tomlowfloor" | "hh" | "tomhighfloor" | "hhpedal"
  | "floor" | "hhopen" | "tomlow" | "tom2" | "crash" | "tom1" | "ride" | "china" | "ridebell" | "tambourine" | "splash"
  | "cowbell" | "crash2" | "vibraslap" | "ride2";

/** Số General MIDI (kênh 10) của từng tiếng trống. */
export const DRUM_GM: Record<DrumKey, number> = {
  kick2: 35, kick: 36, sidestick: 37, snare: 38, handclap: 39, snare2: 40, tomlowfloor: 41, hh: 42, tomhighfloor: 43, hhpedal: 44,
  floor: 45, hhopen: 46, tomlow: 47, tom2: 48, crash: 49, tom1: 50, ride: 51, china: 52, ridebell: 53, tambourine: 54, splash: 55,
  cowbell: 56, crash2: 57, vibraslap: 58, ride2: 59,
};
export const GM_DRUM: Record<number, DrumKey> = Object.fromEntries(Object.entries(DRUM_GM).map(([k, v]) => [v, k as DrumKey]));

/** Tên tiếng Việt và phím tắt bàn phím (giữ như bản cũ: A S D F G H J K L, Q W E). */
export const DRUM_LABELS: Record<DrumKey, string> = {
  kick: "Trống bass (kick)", kick2: "Trống bass 2", sidestick: "Gõ vành", snare: "Trống snare", handclap: "Vỗ tay", snare2: "Snare điện",
  tomlowfloor: "Tom sàn trầm", hh: "Hi-hat đóng", tomhighfloor: "Tom sàn cao", hhpedal: "Hi-hat chân", floor: "Tom sàn", hhopen: "Hi-hat mở",
  tomlow: "Tom trầm", tom2: "Tom 2", crash: "Crash", tom1: "Tom 1", ride: "Ride", china: "China", ridebell: "Chuông ride",
  tambourine: "Tambourine", splash: "Splash", cowbell: "Cowbell", crash2: "Crash 2", vibraslap: "Vibraslap", ride2: "Ride 2",
};
export const DRUM_KEYS: Record<string, DrumKey> = {
  KeyA: "kick", KeyS: "snare", KeyD: "hh", KeyF: "tom1", KeyG: "tom2", KeyH: "floor", KeyJ: "crash", KeyK: "ride", KeyL: "crash2",
  KeyQ: "hhopen", KeyW: "hhpedal", KeyE: "ridebell",
};

/** Tiếng trống có trên bộ trống vẽ sẵn; tiếng khác được quy về mặt trống gần nhất để sáng lên. */
export const PAD_OF: Record<DrumKey, DrumKey> = {
  kick: "kick", kick2: "kick", sidestick: "snare", snare: "snare", handclap: "snare", snare2: "snare", tomlowfloor: "floor", hh: "hh",
  tomhighfloor: "floor", hhpedal: "hh", floor: "floor", hhopen: "hh", tomlow: "tom2", tom2: "tom2", crash: "crash", tom1: "tom1",
  ride: "ride", china: "crash2", ridebell: "ride", tambourine: "hh", splash: "crash", cowbell: "ride", crash2: "crash2", vibraslap: "snare", ride2: "ride",
};

/** Nhận tiếng trống theo tên nhạc cụ trong part-list (ưu tiên), rồi theo số MIDI (như classify() bản cũ). */
export function classifyDrum(name: string, midi: number | null): DrumKey | null {
  const n = String(name || "").trim().toLowerCase().replace(/[-_]+/g, " ");
  if (/crash.*(?:2|second)/.test(n)) return "crash2";
  if (/crash/.test(n)) return "crash";
  if (/ride.*bell/.test(n)) return "ridebell";
  if (/ride.*(?:2|second)/.test(n)) return "ride2";
  if (/ride/.test(n)) return "ride";
  if (/open.*hi.?hat/.test(n)) return "hhopen";
  if (/pedal.*hi.?hat/.test(n)) return "hhpedal";
  if (/closed.*hi.?hat|hi.?hat|hi hat/.test(n)) return "hh";
  if (/side.?stick|cross.?stick|rim.*click/.test(n)) return "sidestick";
  if (/electric.*snare/.test(n)) return "snare2";
  if (/snare|rimshot/.test(n)) return "snare";
  if (/bass.*(?:drum|2)|kick.*2/.test(n)) return /2/.test(n) ? "kick2" : "kick";
  if (/bass drum|kick/.test(n)) return "kick";
  if (/low floor tom/.test(n)) return "tomlowfloor";
  if (/high floor tom/.test(n)) return "tomhighfloor";
  if (/low.mid tom/.test(n)) return "tomlow";
  if (/hi.mid tom/.test(n)) return "tom2";
  if (/high tom/.test(n)) return "tom1";
  if (/low tom/.test(n)) return "tomlow";
  if (/floor tom/.test(n)) return "floor";
  if (/tom/.test(n)) return "tom2";
  if (/splash/.test(n)) return "splash";
  if (/china/.test(n)) return "china";
  if (/cowbell/.test(n)) return "cowbell";
  if (/tambourine/.test(n)) return "tambourine";
  if (/vibraslap/.test(n)) return "vibraslap";
  if (/hand clap/.test(n)) return "handclap";
  return midi != null ? GM_DRUM[midi] ?? null : null;
}

/** Bản không khai báo nhạc cụ: đoán theo vị trí in (quy ước khuông trống phổ biến) như bản cũ. */
function byPosition(n: Note): DrumKey {
  const s = n.step, o = n.octave;
  if (s === "E" && o === 4) return "kick";
  if (s === "F" && o === 4) return "kick";
  if (s === "C" && o === 5) return "snare";
  if (s === "A" && o === 4) return "floor";
  if ((s === "A" || s === "G") && o === 5) return n.notehead === "circle-x" || n.notehead === "circled" ? "hhopen" : "hh";
  if (s === "E" && o === 5) return "tom1";
  if (s === "D" && o === 5) return "tom2";
  if (s === "B" && o === 5) return "crash";
  if (s === "F" && o === 5) return "ride";
  if (s === "D" && o === 4) return "hhpedal";
  if (n.notehead === "x") return "hh";
  return "snare";
}

export interface DrumHit {
  inst: DrumKey;
  /** Bè chứa nốt (bản hòa tấu có thể có bè trống giữa các bè kèn). */
  part: number;
  playTick: number;
  noteId: number;
  measure: number;
  occurrenceId: string;
  /** Lực gõ (MIDI 1…127): nốt có dấu nhấn mạnh hơn. */
  velocity: number;
}

/** Tiếng trống của một nốt không cao độ (null với nốt có cao độ / dấu lặng). */
export function drumOf(score: Score, n: Note): DrumKey | null {
  if (n.rest || !n.unpitched) return null;
  const list = score.parts[n.part]?.instruments ?? [];
  const inst = n.instrument ? list.find((i) => i.id === n.instrument) : list.length === 1 ? list[0] : undefined;
  if (inst) {
    const k = classifyDrum(inst.name, inst.midiUnpitched);
    if (k) return k;
  }
  return byPosition(n);
}

/** Mọi tiếng gõ theo thứ tự phát (đã trải lặp), cùng trục tick với timeline. */
export function drumHits(score: Score, tl: Timeline): DrumHit[] {
  const byMeasure = new Map<number, { n: Note; inst: DrumKey }[]>();
  for (const n of score.notes) {
    // Nốt nối dây phía sau không gõ lại.
    if (n.tieStop) continue;
    const inst = drumOf(score, n);
    if (!inst) continue;
    const arr = byMeasure.get(n.measure);
    if (arr) arr.push({ n, inst });
    else byMeasure.set(n.measure, [{ n, inst }]);
  }
  const hits: DrumHit[] = [];
  for (const occ of tl.occurrences) {
    const m = score.measures[occ.measure];
    if (!m) continue;
    const offset = occ.playTick - m.startTick;
    for (const { n, inst } of byMeasure.get(occ.measure) ?? []) {
      hits.push({ inst, part: n.part, playTick: n.tick + offset - (n.grace ? PPQ / 16 : 0), noteId: n.id, measure: occ.measure, occurrenceId: occ.occurrenceId, velocity: n.grace ? 60 : 96 });
    }
  }
  hits.sort((a, b) => a.playTick - b.playTick || DRUM_GM[a.inst] - DRUM_GM[b.inst]);
  return hits;
}

/** Timeline phát trống: các nốt là tiếng gõ, midi = số General MIDI của tiếng trống (để Transport hẹn giờ như piano). */
export function drumTimeline(tl: Timeline, hits: DrumHit[]): Timeline {
  const notes: PlayNote[] = hits.map((h) => ({
    noteId: h.noteId, part: h.part, staff: 0, voice: "1", midi: DRUM_GM[h.inst], playTick: h.playTick, durationTicks: PPQ / 4, grace: false, occurrenceId: h.occurrenceId,
  }));
  return { ...tl, notes };
}

/**
 * Chế độ luyện tập: tìm nốt cùng tiếng trống gần nhất chưa đánh, trong ±0,16 giây (theo đồng hồ thật như bản cũ).
 * Trả về chỉ số nốt được tính đúng, hoặc -1 nếu đánh sai tiếng / lệch nhịp.
 */
export function judgeDrumHit(tl: Timeline, hits: DrumHit[], done: Set<number>, inst: DrumKey, tickNow: number, rate: number, window = 0.16): number {
  const now = tickToSeconds(tl, tickNow, rate);
  let best = -1, diff = Infinity;
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (done.has(i) || PAD_OF[h.inst] !== PAD_OF[inst]) continue;
    const d = Math.abs(tickToSeconds(tl, h.playTick, rate) - now);
    if (d < diff) {
      diff = d;
      best = i;
    }
    if (h.playTick > tickNow && d > window) break;
  }
  return best >= 0 && diff <= window ? best : -1;
}

/** Bài mẫu khi chưa gắn bản trống: 4 ô nhịp điệu rock cơ bản (hi-hat móc đơn, kick phách 1–3, snare phách 2–4, crash đầu bài). */
export function demoDrumXml(): string {
  const note = (step: string, oct: number, inst: string, type: string, dur: number, opts: { chord?: boolean; head?: string; stem?: string } = {}) =>
    `<note>${opts.chord ? "<chord/>" : ""}<unpitched><display-step>${step}</display-step><display-octave>${oct}</display-octave></unpitched><duration>${dur}</duration><instrument id="${inst}"/><voice>${opts.stem === "down" ? 2 : 1}</voice><type>${type}</type><stem>${opts.stem ?? "up"}</stem>${opts.head ? `<notehead>${opts.head}</notehead>` : ""}</note>`;
  const bar = (i: number) => {
    let up = "";
    for (let e = 0; e < 8; e++) {
      const first = i === 0 && e === 0;
      up += note(first ? "A" : "G", 5, first ? "P1-I50" : "P1-I43", "eighth", 1, { head: "x" });
      if (e === 2 || e === 6) up += note("C", 5, "P1-I39", "eighth", 1, { chord: true });
    }
    const down = note("F", 4, "P1-I37", "quarter", 2, { stem: "down" }) + `<note><rest/><duration>2</duration><voice>2</voice><type>quarter</type></note>` + note("F", 4, "P1-I37", "quarter", 2, { stem: "down" }) + note("F", 4, "P1-I37", "eighth", 1, { stem: "down" }) + note("F", 4, "P1-I37", "eighth", 1, { stem: "down" });
    const attrs = i === 0 ? `<attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>percussion</sign><line>2</line></clef></attributes><direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>90</per-minute></metronome></direction-type><sound tempo="90"/></direction>` : "";
    return `<measure number="${i + 1}">${attrs}${up}<backup><duration>8</duration></backup>${down}</measure>`;
  };
  const inst = (id: string, name: string, midi: number) => `<score-instrument id="${id}"><instrument-name>${name}</instrument-name></score-instrument><midi-instrument id="${id}"><midi-channel>10</midi-channel><midi-unpitched>${midi}</midi-unpitched></midi-instrument>`;
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>Nhịp rock cơ bản</work-title></work><part-list><score-part id="P1"><part-name>Trống</part-name>${inst("P1-I37", "Bass Drum", 36)}${inst("P1-I39", "Acoustic Snare", 38)}${inst("P1-I43", "Closed Hi-Hat", 42)}${inst("P1-I50", "Crash Cymbal", 49)}</score-part></part-list><part id="P1">${[0, 1, 2, 3].map(bar).join("")}</part></score-partwise>`;
}
