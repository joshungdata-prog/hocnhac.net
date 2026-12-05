/**
 * Học Kèn & Hòa tấu: nhận loại kèn của từng bè, bảng thế bấm, và bộ nghe cao độ cho chế độ Luyện kèn.
 * Bảng thế bấm và cách đoán nhạc cụ giữ đúng như module brass của bản V10.14F.
 */
import type { Note, Part, PlayNote, Score, Timeline } from "./types";

/** Bộ tiếng mẫu (FluidR3_GM) dùng để phát bè. */
export type BrassPreset = "trumpet" | "trombone" | "tuba" | "french_horn" | "alto_sax" | "tenor_sax" | "clarinet" | "flute" | "percussion";

export const BRASS_PRESETS: { key: BrassPreset; label: string }[] = [
  { key: "trumpet", label: "Trumpet" },
  { key: "trombone", label: "Trombone" },
  { key: "tuba", label: "Tuba" },
  { key: "french_horn", label: "Horn" },
  { key: "alto_sax", label: "Sax Alto" },
  { key: "tenor_sax", label: "Sax Tenor" },
  { key: "clarinet", label: "Clarinet" },
  { key: "flute", label: "Flute" },
  { key: "percussion", label: "Bộ gõ" },
];

const GM_PRESET: Record<number, BrassPreset> = { 57: "trumpet", 58: "trombone", 59: "tuba", 61: "french_horn", 66: "alto_sax", 67: "tenor_sax", 72: "clarinet", 74: "flute" };

/** Đoán bộ tiếng theo tên bè (như presetFor của bản cũ). */
export function brassPreset(part: Part, score?: Score, index?: number): BrassPreset {
  const n = part.name.toLowerCase();
  const unpitched = score && index !== undefined && score.notes.some((x) => x.part === index && x.unpitched);
  if (unpitched || /drum|snare|cymbal|trống|gõ|perc/.test(n)) return "percussion";
  if (/sax/.test(n)) return /ten|terno|barit/.test(n) ? "tenor_sax" : "alto_sax";
  if (/bariton|euphon|trombon/.test(n)) return "trombone";
  if (/tuba|helic|helik|bass/.test(n)) return "tuba";
  if (/horn|corno/.test(n)) return "french_horn";
  if (/clar/.test(n)) return "clarinet";
  if (/flut|sáo/.test(n)) return "flute";
  return (part.midiProgram ? GM_PRESET[part.midiProgram] : undefined) ?? "trumpet";
}

export type FingeringKind = "valves" | "slide" | "tall" | "chart" | "custom";

export interface BrassProfile {
  id: string;
  name: string;
  kind: FingeringKind;
  /** Tra bảng theo nốt viết hay âm thực. */
  basis: "written" | "sounding";
  map?: Record<number, string>;
  /** Kèn gỗ: tầm nốt có hình thế bấm, và tiền tố tên file hình. */
  min?: number;
  max?: number;
  prefix?: string;
  intro: string;
}

const seq = (start: number, values: string): Record<number, string> => Object.fromEntries(values.split(" ").map((v, i) => [start + i, v]));
const TRUMPET = seq(54, "123 13 23 12 1 2 0 123 13 23 12 1 2 0 23 12 1 2 0 12 1 2 0 1 2 0 23 12 1 2 0 12 1 2 0");
const LOW_BRASS = seq(28, "123 13 23 12 1 2 0 123 13 23 12 1 2 0 23 12 1 2 0 12 1 2 0 1 2 0 23 12 1 2 0");
const TROMBONE = seq(40, "7 6 5 4 3 2 1 7 6 5 4 3 2 1 5 4 3 2 1 4 3 2 1 3 2 1 5 4 3 2 1");

export const BRASS_PROFILES: Record<string, BrassProfile> = {
  trumpet_bb: { id: "trumpet_bb", name: "Trumpet B♭ · 3 van", kind: "valves", basis: "written", map: TRUMPET, intro: "Trumpet B♭ dùng ba van. Van 1 hạ một cung, van 2 hạ nửa cung, van 3 hạ một cung rưỡi. Số 0 là không nhấn van. Giữ luồng hơi đều; luyện chậm từng câu trước khi tăng tempo." },
  trombone: { id: "trombone", name: "Trombone tenor B♭ · cần kéo", kind: "slide", basis: "sounding", map: TROMBONE, intro: "Trombone tenor có bảy vị trí cần kéo cơ bản. Vị trí 1 thu gần, vị trí 7 kéo xa nhất; khoảng cách giữa các vị trí không hoàn toàn bằng nhau. Giữ khẩu hình và luồng hơi ổn định khi chuyển vị trí, dùng tai điều chỉnh âm chuẩn." },
  helicon_bb: { id: "helicon_bb", name: "Helicon B♭ · 3 van", kind: "tall", basis: "sounding", map: LOW_BRASS, intro: "Helicon có thân ống cuộn để mang quanh vai, loa hướng ra ngoài. Bảng mặc định dành cho Helicon B♭ ba van." },
  sousaphone_bb: { id: "sousaphone_bb", name: "Sousaphone B♭ · 3 van", kind: "tall", basis: "sounding", map: LOW_BRASS, intro: "Sousaphone là tuba diễu hành: thân ống cuộn quanh người, loa lớn hướng ra trước. Thế bấm giống Tuba B♭ ba van. Đứng thẳng, giữ hơi đều khi vừa đi vừa thổi." },
  tuba_bb: { id: "tuba_bb", name: "Tuba B♭ · 3 van", kind: "tall", basis: "sounding", map: LOW_BRASS, intro: "Tuba B♭ đảm nhiệm bè trầm. Hít sâu, thả lỏng vai, giữ hơi đều và không ép môi. Kèn C, E♭, F hoặc hệ bốn van cần bảng riêng." },
  baritone_bc: { id: "baritone_bc", name: "Baritone/Euphonium B♭ · khóa Fa", kind: "tall", basis: "sounding", map: Object.fromEntries(Object.entries(LOW_BRASS).map(([m, v]) => [+m + 12, v])), intro: "Baritone/Euphonium là kèn đồng âm trung trầm. Bản khóa Fa thường ghi âm thực. Giữ cổ họng thoáng và chuyển van dứt khoát, tránh siết môi." },
  baritone_tc: { id: "baritone_tc", name: "Baritone/Euphonium B♭ · khóa Sol", kind: "tall", basis: "written", map: Object.fromEntries(Object.entries(TRUMPET).filter(([m]) => +m <= 84)), intro: "Bè Baritone/Euphonium B♭ khóa Sol dùng nốt viết: cùng thế bấm với Trumpet nhưng âm thực trầm hơn." },
  alto_sax: { id: "alto_sax", name: "Saxophone Alto E♭", kind: "chart", basis: "written", min: 58, max: 90, prefix: "alto-saxophone", intro: "Saxophone Alto là kèn gỗ dăm đơn. Tay trái đặt phía trên, tay phải phía dưới. Hình phím theo từng nốt viết; một số nốt có thế bấm thay thế." },
  baritone_sax: { id: "baritone_sax", name: "Saxophone Baritone E♭", kind: "chart", basis: "written", min: 58, max: 90, prefix: "baritone-saxophone", intro: "Saxophone Baritone thuộc bộ kèn gỗ, khác Baritone/Euphonium thuộc bộ kèn đồng. Hình chỉ phím theo nốt viết, từ B♭3 đến F♯6." },
  clarinet_boehm: { id: "clarinet_boehm", name: "Clarinet B♭ · hệ Boehm", kind: "chart", basis: "written", min: 52, max: 91, prefix: "clarinet-boehm", intro: "Clarinet B♭ hệ Boehm dùng dăm đơn. Che kín lỗ bằng phần thịt ngón tay, thả lỏng hai bàn tay." },
  clarinet_german: { id: "clarinet_german", name: "Clarinet B♭ · hệ German", kind: "chart", basis: "written", min: 52, max: 91, prefix: "clarinet-german", intro: "Hệ phím German khác Boehm ở nhiều thế bấm. Dùng đúng hệ của cây kèn." },
  custom: { id: "custom", name: "Nhạc cụ khác", kind: "custom", basis: "written", map: {}, intro: "Theo dõi ký hiệu và hướng dẫn của giáo viên cho nhạc cụ này." },
};

/** Đoán bảng thế bấm theo tên bè (như guess() của bản cũ). */
export function guessProfile(part: Part, preset: BrassPreset): string {
  const n = part.name.toLowerCase();
  const tr = part.transpose ?? 0;
  if (/sax/.test(n)) return /barit/.test(n) ? "baritone_sax" : /alto/.test(n) ? "alto_sax" : "custom";
  if (/bariton|euphon/.test(n)) return tr <= -12 ? "baritone_tc" : "baritone_bc";
  if (/trombon/.test(n)) return "trombone";
  if (/sousa|xu ?da|xuda/.test(n)) return "sousaphone_bb";
  if (/helic|helik/.test(n)) return "helicon_bb";
  if (/tuba|bass/.test(n) && preset !== "percussion") return "tuba_bb";
  if (preset === "trumpet") return "trumpet_bb";
  if (preset === "clarinet") return "clarinet_boehm";
  return "custom";
}

/** Cấu hình riêng một bè do giáo viên đặt (cfg.parts[id] của bản cũ). */
export interface BrassPartConfig {
  visible?: boolean;
  preset?: string;
  instrument?: string;
  fingering_basis?: "" | "written" | "sounding";
  fingerings?: Record<string, string>;
  fingering_note?: string;
  /** Alto E♭ đọc bè này (Trumpet B♭): cho dời quãng tám khi nốt vượt tầm Alto. */
  alto_octave?: boolean;
  /** Số người thổi cùng bè (1 = một người; 2–12 = cả tốp, tiếng dày và hoà hơn). */
  players?: number;
}

export interface BrassPartInfo {
  index: number;
  id: string;
  name: string;
  preset: BrassPreset;
  profile: BrassProfile;
  transpose: number;
  visible: boolean;
  pitched: boolean;
  config: BrassPartConfig;
}

export function brassParts(score: Score, configs: Record<string, BrassPartConfig> = {}): BrassPartInfo[] {
  return score.parts.map((p, index) => {
    const config = configs[p.id] ?? {};
    const guessed = brassPreset(p, score, index);
    const preset = (BRASS_PRESETS.some((x) => x.key === config.preset) ? config.preset : guessed) as BrassPreset;
    const profile = BRASS_PROFILES[config.instrument ?? ""] ?? BRASS_PROFILES[guessProfile(p, preset)];
    const pitched = preset !== "percussion" && score.notes.some((n) => n.part === index && n.midi !== null && !n.unpitched);
    return { index, id: p.id, name: p.name || p.id, preset, profile, transpose: p.transpose ?? 0, visible: config.visible !== false, pitched, config };
  });
}

/** Thế bấm của một nốt: số van ("0", "12", "123"…), vị trí cần kéo ("1"…"7") hoặc chuỗi rỗng. */
export function brassFingering(info: BrassPartInfo, writtenMidi: number | null): { midi: number | null; value: string } {
  if (writtenMidi === null) return { midi: null, value: "" };
  const basis = info.config.fingering_basis || info.profile.basis;
  const midi = basis === "sounding" ? writtenMidi + info.transpose : writtenMidi;
  const custom = info.config.fingerings?.[String(midi)];
  return { midi, value: String(custom ?? info.profile.map?.[midi] ?? "") };
}

/** Kèn gỗ: các phím (1…6) phải đóng theo bảng hình, chép từ woodwind-keys.js của bản cũ. */
const WW_SAX = "123456 123456 123456 123456 123456 123456 12345 1234 0 123 123 12 0 1 5 0 123456 123456 12345 1234 0 123 123 12 0 1 2 0 0 0 0 0 0";
export const WOODWIND_KEYS: Record<string, Record<number, string>> = {
  "alto-saxophone": seq(58, WW_SAX),
  "baritone-saxophone": seq(58, WW_SAX),
  "clarinet-boehm": seq(52, "123456 123456 0 0 0 0 1234 1235 0 0 0 0 0 0 1 0 0 0 0 123456 123456 0 0 0 0 1234 1235 0 0 0 0 0 0 2345 0 235 0 0 0 0"),
  "clarinet-german": seq(52, "123456 123456 123456 123456 123456 12345 12346 1234 123 123 12 12 1 1 0 0 0 0 0 123456 123456 123456 123456 123456 12345 12346 1234 123 123 12 12 1 1 0 2346 234 23 123456 12456 1346"),
};

/** Vị trí cần kéo trombone (0 = vị trí 1, 1 = vị trí 7), khoảng cách tăng dần như thực tế. */
export function slideFraction(value: string): number {
  let position = parseFloat(value) || 1;
  if (/short|ngắn|s$/i.test(value)) position -= 0.12;
  if (/long|dài/i.test(value)) position += 0.12;
  position = Math.max(1, Math.min(7, position));
  return (2 ** ((position - 1) / 12) - 1) / (Math.SQRT2 - 1);
}

/** Một bước của chế độ Luyện kèn: một thời điểm có nốt của bè đang luyện. */
export interface BrassStep {
  playTick: number;
  /** Âm thực (để so với micro). */
  midi: number;
  /** Nốt viết (để tra thế bấm). */
  written: number;
  noteId: number;
}

/** Các bước luyện của một bè: mỗi thời điểm một nốt (hợp âm lấy nốt cao nhất), theo trục phát. */
export function brassSteps(score: Score, tl: Timeline, part: number): BrassStep[] {
  const byId = new Map<number, Note>(score.notes.map((n) => [n.id, n]));
  const at = new Map<number, PlayNote>();
  for (const n of tl.notes) {
    if (n.part !== part || n.grace) continue;
    const src = byId.get(n.noteId);
    if (!src || src.unpitched || src.midi === null) continue;
    const old = at.get(n.playTick);
    if (!old || n.midi > old.midi) at.set(n.playTick, n);
  }
  return [...at.values()].sort((a, b) => a.playTick - b.playTick).map((n) => ({ playTick: n.playTick, midi: n.midi, written: byId.get(n.noteId)!.midi!, noteId: n.noteId }));
}

export const centsOff = (hz: number, midi: number) => 1200 * Math.log2(hz / (440 * 2 ** ((midi - 69) / 12)));

/** Dò cao độ tiếng kèn (YIN rút gọn rồi tinh chỉnh, như practice.js của bản cũ). */
export function brassPitch(buffer: ArrayLike<number>, sampleRate: number): { hz: number; rms: number; confidence: number } | null {
  const step = Math.max(1, Math.floor(sampleRate / 12000));
  const N = Math.floor(buffer.length / step);
  const data = new Float32Array(N);
  let energy = 0, mean = 0;
  for (let i = 0; i < N; i++) {
    data[i] = buffer[i * step];
    mean += data[i];
  }
  mean /= N;
  for (let i = 0; i < N; i++) {
    data[i] -= mean;
    energy += data[i] * data[i];
  }
  const rms = Math.sqrt(energy / N);
  if (rms < 0.006) return null;
  const rate = sampleRate / step;
  const win = Math.min(1024, Math.floor(N / 2));
  const min = Math.max(2, Math.floor(rate / 1800));
  const max = Math.min(N - win - 1, Math.ceil(rate / 27));
  if (max <= min) return null;
  const diff = new Float32Array(max + 1);
  let running = 0, tau = -1;
  for (let lag = 1; lag <= max; lag++) {
    let sum = 0;
    for (let i = 0; i < win; i++) {
      const d = data[i] - data[i + lag];
      sum += d * d;
    }
    running += sum;
    diff[lag] = running > 0 ? (sum * lag) / running : 1;
    if (lag > min + 1 && diff[lag - 1] < 0.12 && diff[lag - 1] <= diff[lag] && diff[lag - 1] < diff[lag - 2]) {
      tau = lag - 1;
      break;
    }
  }
  if (tau < 0) return null;
  const rough = tau * step;
  const lo = Math.max(2, rough - step * 2);
  const hi = Math.min(buffer.length - 1025, rough + step * 2);
  const span = Math.min(4096, buffer.length - hi - 1);
  if (hi < lo || span < 64) return null;
  const fine = new Map<number, number>();
  let best = lo, bestSum = Infinity;
  for (let lag = lo - 1; lag <= hi + 1; lag++) {
    let sum = 0;
    for (let i = 0; i < span; i++) {
      const d = buffer[i] - buffer[i + lag];
      sum += d * d;
    }
    fine.set(lag, sum);
    if (lag >= lo && lag <= hi && sum < bestSum) {
      bestSum = sum;
      best = lag;
    }
  }
  const a = fine.get(best - 1)!, b = fine.get(best)!, c = fine.get(best + 1)!;
  const den = a + c - 2 * b;
  const offset = Math.abs(den) > 1e-9 ? (0.5 * (a - c)) / den : 0;
  const hz = sampleRate / (best + Math.max(-1, Math.min(1, offset)));
  if (!Number.isFinite(hz) || hz < 27 || hz > 1800) return null;
  return { hz, rms, confidence: 1 - diff[tau] };
}

export interface GateResult {
  pass: boolean;
  cents: number | null;
  inTune?: boolean;
  awaitRelease?: boolean;
}

/**
 * Cửa chấm nốt của Luyện kèn: thổi đúng trong ±tolerance cent và giữ đủ `hold` giây thì qua nốt.
 * Nốt kế giống nốt vừa qua thì phải nhả hơi (hoặc đổi cao độ) trước, để không qua hai nốt bằng một hơi.
 */
export class BrassGate {
  target: number | null = null;
  private last: number | null = null;
  private awaitRelease = false;
  private stable: number | null = null;
  private release: number | null = null;
  constructor(public tolerance = 10, public hold = 0.18) {}

  setTarget(midi: number | null, reset = false) {
    this.target = midi;
    this.stable = null;
    this.release = null;
    if (reset) this.last = null;
    this.awaitRelease = this.last !== null;
  }

  sample(hz: number | null, time: number): GateResult {
    if (this.target === null) return { pass: false, cents: null };
    const value = hz && hz > 0 ? centsOff(hz, this.target) : null;
    if (this.awaitRelease) {
      const released = !hz || Math.abs(centsOff(hz, this.last ?? this.target)) > 25;
      if (released) {
        if (this.release === null) this.release = time;
        if (time - this.release >= 0.07) {
          this.awaitRelease = false;
          this.release = null;
        }
      } else this.release = null;
      if (this.awaitRelease) return { pass: false, cents: value, awaitRelease: true };
    }
    if (value !== null && Math.abs(value) <= this.tolerance + 1e-6) {
      if (this.stable === null) this.stable = time;
      if (time - this.stable >= this.hold) {
        this.last = this.target;
        this.awaitRelease = true;
        this.stable = null;
        return { pass: true, cents: value, inTune: true };
      }
      return { pass: false, cents: value, inTune: true };
    }
    this.stable = null;
    return { pass: false, cents: value, inTune: false };
  }
}

/** Bài demo khi chưa có file: hai bè Trumpet và Trombone, 4 ô nhịp 4/4, 90 bpm. */
export function demoBrassXml(): string {
  // Trumpet viết (nghe thấp hơn một cung), trombone âm thực; cả bài ở giọng Si giáng trưởng.
  const tpt = [["C", 5, 1, 0], ["D", 5, 1, 0], ["E", 5, 1, 0], ["C", 5, 1, 0], ["E", 5, 1, 0], ["F", 5, 1, 0], ["G", 5, 2, 0], ["G", 5, 1, 0], ["A", 5, 1, 0], ["G", 5, 1, 0], ["F", 5, 1, 0], ["E", 5, 1, 0], ["D", 5, 1, 0], ["C", 5, 2, 0]] as const;
  const tbn = [["B", 2, 4, -1], ["F", 3, 4, 0], ["E", 3, 2, -1], ["F", 3, 2, 0], ["B", 2, 4, -1]] as const;
  const type = (q: number) => (q === 4 ? "whole" : q === 2 ? "half" : "quarter");
  const bars = (notes: readonly (readonly [string, number, number, number])[]) => {
    const out: string[][] = [[]];
    let acc = 0;
    for (const [s, o, q, alt] of notes) {
      if (acc >= 4) {
        out.push([]);
        acc = 0;
      }
      const alter = alt ? `<alter>${alt}</alter>` : "";
      out[out.length - 1].push(`<note><pitch><step>${s}</step>${alter}<octave>${o}</octave></pitch><duration>${q}</duration><voice>1</voice><type>${type(q)}</type></note>`);
      acc += q;
    }
    return out;
  };
  const part = (id: string, ms: string[][], attrs: string) =>
    `<part id="${id}">${ms.map((m, i) => `<measure number="${i + 1}">${i === 0 ? attrs : ""}${m.join("")}</measure>`).join("")}</part>`;
  const head = (clef: string, transpose: string) =>
    `<attributes><divisions>1</divisions><key><fifths>${transpose ? 0 : -2}</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>${transpose}${clef}</attributes><direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>90</per-minute></metronome></direction-type><sound tempo="90"/></direction>`;
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>Bài mẫu kèn</work-title></work>
<part-list><score-part id="P1"><part-name>Trumpet in B♭</part-name><midi-instrument id="P1-I1"><midi-program>57</midi-program></midi-instrument></score-part><score-part id="P2"><part-name>Trombone</part-name><midi-instrument id="P2-I1"><midi-program>58</midi-program></midi-instrument></score-part></part-list>
${part("P1", bars(tpt), head("<clef><sign>G</sign><line>2</line></clef>", "<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>"))}
${part("P2", bars(tbn), head("<clef><sign>F</sign><line>4</line></clef>", ""))}
</score-partwise>`;
}
