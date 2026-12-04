/**
 * Luyện xướng âm ("Chinh phục nốt nhạc"): phần logic thuần, không vẽ, không âm thanh, để kiểm thử được.
 * Luật lấy từ module solfege V4.102 của web cũ (lesson-modules/solfege/index.js):
 * - mỗi bè (phần × khuông × bè) là một làn nốt, bỏ nốt phụ của hợp âm, giữ dấu lặng;
 * - so cao độ "linh hoạt quãng tám": giọng cao hay thấp đều được, sai dưới 0,85 nửa cung là đúng;
 * - cần 2 lần nghe ổn định liên tiếp mới nhận nốt; dò cao độ YIN như bản cũ;
 * - đọc tự do: hát đúng thì nhân vật nhảy sang nốt sau, dấu lặng tự bước qua sau 250 ms;
 * - đọc theo tiết tấu: đếm vào 2 ô nhịp, thời gian chạy theo tempo; lỡ nốt thì "ngã và đọc lại" từ đầu ô trước
 *   hoặc "báo sai và đi tiếp".
 * Khác bản cũ (sửa cho đúng nhạc lý): nốt nối dây gộp thành một nốt, không bắt hát lại.
 */
import { PPQ, type Score } from "./types";

export const SOLFEGE_NAMES = ["Đô", "Đô♯", "Rê", "Rê♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];

/** Tên nốt kiểu Việt Nam, ví dụ "Sol"; null là dấu lặng. */
export function solfegeName(midi: number | null): string {
  if (midi == null) return "Nghỉ";
  return SOLFEGE_NAMES[(Math.round(midi) + 120) % 12];
}
/** Tên kèm quãng tám, ví dụ "Sol4". */
export function solfegeNameOctave(midi: number | null): string {
  if (midi == null) return "Nghỉ";
  const n = Math.round(midi);
  return `${SOLFEGE_NAMES[(n + 120) % 12]}${Math.floor(n / 12) - 1}`;
}

export interface SolfegeNote {
  noteId: number;
  /** Thời điểm bắt đầu (phách đen, tính từ đầu bài viết). */
  t: number;
  /** Trường độ (phách đen), tối thiểu 1/16. */
  d: number;
  midi: number | null;
  rest: boolean;
  measure: string;
}
export interface SolfegeLane {
  id: string;
  label: string;
  part: number;
  staff: number;
  voice: string;
  notes: SolfegeNote[];
}

/** Các làn luyện của bản nhạc (theo thứ tự bè → khuông → bè). Làn chỉ có dấu lặng bị bỏ. */
export function solfegeLanes(score: Score): SolfegeLane[] {
  const byLane = new Map<string, SolfegeNote[]>();
  const order: string[] = [];
  const open = new Map<string, SolfegeNote>();
  const sorted = [...score.notes].filter((n) => !n.grace && !n.chord).sort((a, b) => a.tick - b.tick || a.part - b.part || a.staff - b.staff);
  for (const n of sorted) {
    const id = `${n.part}:${n.staff}:${n.voice}`;
    if (!byLane.has(id)) {
      byLane.set(id, []);
      order.push(id);
    }
    const list = byLane.get(id)!;
    const t = n.tick / PPQ;
    const d = n.durationTicks / PPQ;
    // Nốt nối dây: cộng trường độ vào nốt trước cùng cao độ.
    const prior = open.get(id);
    if (n.tieStop && prior && n.midi !== null && prior.midi === n.midi && Math.abs(prior.t + prior.d - t) < 1e-6) {
      prior.d += d;
      if (!n.tieStart) open.delete(id);
      continue;
    }
    const note: SolfegeNote = { noteId: n.id, t, d: Math.max(0.0625, d), midi: n.rest ? null : n.midi, rest: n.rest || n.midi === null, measure: score.measures[n.measure]?.number ?? String(n.measure + 1) };
    list.push(note);
    if (n.tieStart && !note.rest) open.set(id, note);
    else open.delete(id);
  }
  const lanes: SolfegeLane[] = [];
  const multiStaff = (p: number) => (score.parts[p]?.staves ?? 1) > 1;
  for (const id of order) {
    const notes = byLane.get(id)!;
    if (!notes.some((x) => !x.rest)) continue;
    const [p, s, v] = id.split(":");
    const part = Number(p), staff = Number(s);
    const name = score.parts[part]?.name || `Bè ${part + 1}`;
    const staffLabel = multiStaff(part) ? (score.parts[part].staves === 2 ? (staff === 0 ? " · tay phải" : " · tay trái") : ` · khuông ${staff + 1}`) : "";
    const sameStaffVoices = order.filter((o) => o.startsWith(`${p}:${s}:`) && byLane.get(o)!.some((x) => !x.rest)).length;
    lanes.push({ id, label: `${name}${staffLabel}${sameStaffVoices > 1 ? ` · bè ${v}` : ""}`, part, staff, voice: v, notes });
  }
  return lanes;
}

/** Làn mẫu khi bài chưa có MusicXML riêng (như bản cũ: 16 nốt Đô trưởng). */
export function demoLane(): SolfegeLane {
  const pitch = [60, 62, 64, 67, 69, 67, 65, 64, 62, 60, 64, 67, 72, 69, 67, 64];
  return {
    id: "demo", label: "Bài mẫu · Đô trưởng", part: 0, staff: 0, voice: "1",
    notes: pitch.map((m, i) => ({ noteId: i, t: i * 0.85, d: 0.75, midi: m, rest: false, measure: String(1 + Math.floor(i / 4)) })),
  };
}

/**
 * Dò cao độ giọng hát (pitchDetect của bản cũ): hạ mẫu về ~12 kHz, YIN, nội suy parabol.
 * Trả số MIDI thực (có phần lẻ) trong khoảng 78–1100 Hz, hoặc null khi quá nhỏ/không rõ.
 */
export function solfegePitch(buf: ArrayLike<number>, sr: number, sensitivity = 0.5): number | null {
  const decim = Math.max(1, Math.round(sr / 12000)), hzSr = sr / decim;
  const n = Math.min(4096, Math.floor(buf.length / decim));
  const wave = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let k = 0; k < decim; k++) v += buf[i * decim + k] || 0;
    v /= decim;
    wave[i] = v;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / Math.max(1, n));
  if (rms < 0.0025 + (0.009 - 0.0025) * (1 - sensitivity)) return null;
  const minLag = Math.max(8, Math.floor(hzSr / 1100)), maxLag = Math.min(Math.floor(hzSr / 78), Math.floor(n / 2) - 1);
  if (maxLag <= minLag) return null;
  const diff = new Float32Array(maxLag + 2), norm = new Float32Array(maxLag + 2);
  const limit = n - maxLag;
  for (let tau = 1; tau <= maxLag; tau++) {
    let d = 0;
    for (let i = 0; i < limit; i++) {
      const x = wave[i] - wave[i + tau];
      d += x * x;
    }
    diff[tau] = d;
  }
  let acc = 0, best = -1, lowest = 1;
  for (let tau = 1; tau <= maxLag; tau++) {
    acc += diff[tau];
    norm[tau] = acc > 0 ? (diff[tau] * tau) / acc : 1;
    if (tau < minLag) continue;
    if (norm[tau] < lowest) {
      lowest = norm[tau];
      best = tau;
    }
    if (norm[tau] < 0.15) {
      // Tính tiếp giá trị kế để đi xuống tới đáy.
      while (tau < maxLag) {
        const nx = tau + 1;
        acc += diff[nx];
        norm[nx] = acc > 0 ? (diff[nx] * nx) / acc : 1;
        if (norm[nx] < norm[tau]) tau = nx;
        else break;
      }
      best = tau;
      break;
    }
  }
  if (best < minLag || norm[best] > 0.29) return null;
  const a = norm[best - 1] || norm[best], b = norm[best], c = norm[best + 1] || b;
  const interp = Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / (a - 2 * b + c || 1)));
  const f = hzSr / (best + interp);
  return f >= 78 && f <= 1100 ? 69 + 12 * Math.log2(f / 440) : null;
}

/** So cao độ hát với nốt cần hát. Mặc định chấp nhận khác quãng tám (±12, ±24); "strict" bắt đúng quãng tám. */
export function matchSungPitch(heard: number, expected: number | null, strict = false): { ok: boolean; difference: number; octaveShift: number; matched: number } {
  if (!Number.isFinite(heard) || expected == null || !Number.isFinite(expected)) return { ok: false, difference: Infinity, octaveShift: 0, matched: heard };
  if (strict) {
    const d = Math.abs(heard - expected);
    return { ok: d < 0.85, difference: d, octaveShift: 0, matched: heard };
  }
  let best = { difference: Infinity, octaveShift: 0, matched: heard };
  for (const shift of [0, 12, -12, 24, -24]) {
    const candidate = heard + shift, d = Math.abs(candidate - expected);
    if (d < best.difference) best = { difference: d, octaveShift: shift, matched: candidate };
  }
  return { ...best, ok: best.difference < 0.85 };
}

/**
 * Lọc micro như bản cũ: ngưỡng ồn tự thích nghi, lấy trung vị 4 lần dò gần nhất,
 * chỉ trả cao độ khi có ít nhất 2 lần dò và tất cả lệch nhau dưới 1,2 nửa cung.
 */
export class MicStabilizer {
  noiseFloor = 0.004;
  private recent: (number | null)[] = [];
  constructor(public sensitivity = 0.5) {}
  reset() {
    this.recent = [];
  }
  push(input: Float32Array, sampleRate: number): number | null {
    let s = 0;
    for (let i = 0; i < input.length; i++) s += input[i] * input[i];
    const energy = Math.sqrt(s / Math.max(1, input.length));
    if (energy < this.noiseFloor * 1.6) this.noiseFloor = this.noiseFloor * 0.98 + energy * 0.02;
    else if (energy < this.noiseFloor * 2.5) this.noiseFloor = this.noiseFloor * 0.997 + energy * 0.003;
    const gate = Math.max(0.004, this.noiseFloor * (2.0 + (0.7 - this.sensitivity) * 1.5));
    const candidate = energy > gate ? solfegePitch(input, sampleRate, this.sensitivity) : null;
    return this.pushValue(candidate);
  }
  /** Phần lọc trung vị (tách riêng để kiểm thử). */
  pushValue(candidate: number | null): number | null {
    this.recent.push(candidate);
    if (this.recent.length > 4) this.recent.shift();
    const valid = this.recent.filter((v): v is number => v != null);
    if (valid.length < 2) return null;
    const median = [...valid].sort((a, b) => a - b)[Math.floor(valid.length / 2)];
    return valid.every((v) => Math.abs(v - median) < 1.2) ? median : null;
  }
}

export type ReadingMode = "free" | "rhythm";
export type WrongPolicy = "retry" | "continue";
export type GamePhase = "idle" | "launch" | "count" | "done";
export type GameSound = { kind: "correct" } | { kind: "wrong" } | { kind: "harmony"; midi: number };

export interface Flight { from: number; to: number; start: number; duration: number }
export interface HitJump { index: number; start: number; duration: number; to: number; burst: boolean }

/** Thời gian khởi động (nhân vật ra sân khấu) trước khi bắt đầu, như bản cũ. */
export const INTRO_MS = 1650;
const COUNT_IN_MEASURES = 2;

/**
 * Trạng thái một lượt luyện. Giao diện gọi update() mỗi khung hình, hear() khi micro có cao độ,
 * press() khi bấm phím ảo/nốt; đọc các trường công khai để vẽ. Âm thanh cần phát nằm trong `sounds` (giao diện lấy ra rồi xóa).
 */
export class SolfegeGame {
  notes: SolfegeNote[] = [];
  readingMode: ReadingMode = "free";
  wrongPolicy: WrongPolicy = "retry";
  bpm = 60;
  transpose = 0;
  strict = false;
  /** Số phách đen mỗi ô (theo nhịp của bài). */
  measureQ = 4;

  playing = false;
  phase: GamePhase = "idle";
  introMs = 0;
  /** Vị trí thời gian (phách đen); âm khi đang đếm vào. */
  q = 0;
  freeIndex = 0;
  hits = new Set<number>();
  bad = new Set<number>();
  flight: Flight | null = null;
  hitJump: HitJump | null = null;
  fallUntil = 0;
  micStable = 0;
  finished = false;
  /** Đọc theo tiết tấu: số nốt đúng cao độ và đúng thời điểm. */
  grade = { pitch: 0, timing: 0 };
  sounds: GameSound[] = [];
  /** Thông báo ngắn cho người học. */
  message = "Sẵn sàng";
  private restStarted = 0;
  private currentIndex = -1;

  get countInQ() {
    return this.measureQ * COUNT_IN_MEASURES;
  }
  get endTime() {
    return this.notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);
  }
  get pitchedCount() {
    return this.notes.filter((n) => !n.rest).length;
  }
  expected(index: number): number | null {
    const n = this.notes[index];
    return n?.midi == null ? null : n.midi + this.transpose;
  }

  load(notes: SolfegeNote[], measureQ = 4) {
    this.notes = notes;
    this.measureQ = Math.max(1, measureQ);
    this.reset();
  }

  reset() {
    this.playing = false;
    this.phase = "idle";
    this.introMs = 0;
    this.q = -this.countInQ;
    this.freeIndex = 0;
    this.hits.clear();
    this.bad.clear();
    this.flight = null;
    this.hitJump = null;
    this.fallUntil = 0;
    this.micStable = 0;
    this.finished = false;
    this.grade = { pitch: 0, timing: 0 };
    this.restStarted = 0;
    this.currentIndex = -1;
    this.message = "Sẵn sàng";
  }

  /** Nút Bắt đầu / Tạm dừng. */
  toggle() {
    if (!this.notes.length) return;
    if (this.finished || this.q >= this.endTime) this.reset();
    this.playing = !this.playing;
    if (this.playing && this.phase === "idle") {
      this.introMs = 0;
      this.phase = "launch";
      this.q = -this.countInQ;
    }
  }

  /** Nốt đang cần hát. */
  currentIndexAt(): number {
    const notes = this.notes;
    if (this.readingMode === "free") return Math.max(0, Math.min(this.freeIndex, notes.length - 1));
    if (this.q < 0) return 0;
    let i = notes.findIndex((n) => this.q >= n.t && this.q < n.t + n.d);
    if (i < 0) i = this.q >= this.endTime ? notes.length - 1 : Math.max(0, notes.findIndex((n) => n.t >= this.q));
    return i < 0 ? 0 : i;
  }

  private beginTravel(from: number, to: number, now: number) {
    const a = this.notes[from];
    if (!a || this.flight) return false;
    const b = this.notes[to];
    const dist = b ? Math.max(1, b.t - a.t) : Math.max(1, this.endTime - a.t);
    const leap = Math.abs((b?.midi ?? a.midi ?? 60) - (a.midi ?? 60));
    this.flight = { from, to, start: now, duration: Math.max(750, Math.min(1750, 650 + Math.min(850, dist * 150) + leap * 26)) };
    this.message = b?.rest ? "✓ Đi qua dấu lặng" : `✓ ${solfegeNameOctave(this.expected(from))} · bước sang ${b ? solfegeNameOctave(this.expected(to)) : "kết thúc"}`;
    return true;
  }

  private accept(index: number, now: number, origin: "mic" | "piano" | "score") {
    const n = this.notes[index];
    if (!n || n.rest || this.hits.has(index) || this.flight) return false;
    this.hits.add(index);
    if (this.readingMode === "rhythm") {
      this.grade.pitch++;
      if (Math.abs(this.q - n.t) <= Math.max(0.16, n.d * 0.23)) this.grade.timing++;
    }
    if (this.readingMode === "rhythm") {
      // Đọc theo tiết tấu: nhân vật chạy theo nhịp, không dừng lại nhảy như đọc tự do
      // (bản cũ dừng nhịp trong lúc bay nên nốt sau dễ bị tính trượt khi tempo nhanh).
      this.sounds.push({ kind: "correct" });
      this.message = origin === "piano" ? "Đúng phím ✓" : origin === "score" ? "Đúng nốt ✓" : "Đúng cao độ ✓";
      return true;
    }
    let to = index + 1;
    if (this.readingMode === "free") while (to < this.notes.length && this.notes[to].rest) to++;
    // Giữ nốt tới khi đầu nhân vật chạm bóng nốt (820 ms), rồi mới bước sang nốt sau.
    this.hitJump = { index, start: now, duration: 820, to, burst: false };
    this.message = origin === "piano" ? "Đúng phím ✓" : origin === "score" ? "Đúng nốt ✓" : "Đúng cao độ ✓";
    return true;
  }

  /** Mỗi khung hình. dt tính bằng ms (đã chặn tối đa 80 ms như bản cũ). */
  update(now: number, dtRaw: number) {
    const dt = Math.min(80, Math.max(0, dtRaw));
    const notes = this.notes;
    if (!notes.length) return;
    if (this.playing && this.phase === "launch") {
      this.introMs += dt;
      if (this.introMs >= INTRO_MS) {
        if (this.readingMode === "free") {
          this.phase = "done";
          this.q = 0;
          this.freeIndex = 0;
          this.currentIndex = -1;
          this.message = "🎙 Sẵn sàng · đọc đúng nốt để tiến lên";
        } else {
          this.phase = "count";
          this.q = -this.countInQ;
        }
      }
    }
    if (this.playing && now > this.fallUntil && (this.readingMode === "rhythm" || this.q < 0) && (this.phase === "count" || this.phase === "done") && !this.flight) {
      this.q += ((dt / 1000) * this.bpm) / 60;
      if (this.q >= this.endTime + 0.06) {
        this.playing = false;
        this.finished = true;
        this.message = this.readingMode === "rhythm" ? `Hoàn thành · Đúng cao độ ${this.grade.pitch}/${this.pitchedCount} · Đúng thời điểm ${this.grade.timing}` : "Hoàn thành lượt luyện tập";
      }
    }
    if (this.phase === "count" && this.q >= 0) this.phase = "done";

    if (this.flight && now - this.flight.start >= this.flight.duration) {
      const f = this.flight;
      for (let j = f.from + 1; j < Math.min(f.to, notes.length); j++) if (notes[j].rest) this.hits.add(j);
      this.freeIndex = f.to;
      if (this.readingMode === "free") this.q = f.to < notes.length ? notes[f.to].t + 0.0001 : this.endTime + 0.1;
      if (f.to >= notes.length) {
        this.playing = false;
        this.finished = true;
        this.message = this.readingMode === "rhythm" ? `Hoàn thành · Đúng cao độ ${this.grade.pitch}/${this.pitchedCount} · Đúng thời điểm ${this.grade.timing}` : "🎉 Hoàn thành cả bài!";
      }
      this.flight = null;
      this.currentIndex = -1;
      this.micStable = 0;
    }

    const index = this.currentIndexAt();
    const focus = notes[index];
    // Đọc tự do: dấu lặng không hát được, tự bước qua sau 250 ms.
    if (this.playing && this.readingMode === "free" && this.phase === "done" && this.q >= 0 && focus?.rest && !this.flight && !this.hitJump) {
      if (!this.restStarted) this.restStarted = now;
      this.message = "Dấu lặng · đang bước qua";
      if (now - this.restStarted >= 250) {
        let next = index + 1;
        while (next < notes.length && notes[next].rest) next++;
        this.beginTravel(index, next, now);
        this.restStarted = 0;
      }
    } else if (!focus?.rest) this.restStarted = 0;

    if (this.hitJump) {
      const hj = this.hitJump;
      if (!hj.burst && now - hj.start >= hj.duration * 0.5) {
        hj.burst = true;
        this.sounds.push({ kind: "correct" });
      }
      if (now - hj.start >= hj.duration) {
        this.hitJump = null;
        this.beginTravel(hj.index, hj.to, now);
      }
    }

    // Đọc theo tiết tấu: rời một nốt chưa hát đúng là lỗi.
    if (this.currentIndex !== index) {
      const prevIndex = this.currentIndex;
      if (prevIndex >= 0 && this.playing && this.readingMode === "rhythm" && now > this.fallUntil && this.q >= 0 && !this.hits.has(prevIndex) && !notes[prevIndex].rest) {
        this.bad.add(prevIndex);
        this.sounds.push({ kind: "wrong" });
        if (this.wrongPolicy === "retry") {
          this.fallUntil = now + 480;
          this.q = Math.max(0, Math.floor(Math.max(0, notes[prevIndex].t - this.measureQ) / this.measureQ) * this.measureQ);
          this.message = "Chưa đúng · đọc lại từ ô trước";
          this.currentIndex = -1;
          return;
        }
        this.message = "⚠️ Sai nốt · tiếp tục";
      }
      this.currentIndex = index;
      this.micStable = 0;
      if (this.playing && this.q >= 0 && focus?.midi != null) this.sounds.push({ kind: "harmony", midi: focus.midi + this.transpose });
    }
  }

  /** Cao độ ổn định từ micro (hoặc null khi im lặng). Trả kết quả so để hiện kim chỉnh âm. */
  hear(midi: number | null, now: number) {
    if (midi == null) {
      this.micStable = 0;
      return null;
    }
    const index = this.currentIndexAt();
    const focus = this.notes[index];
    const expected = this.expected(index);
    const match = matchSungPitch(midi, expected, this.strict);
    if (match.difference < 0.85) this.micStable = Math.min(4, this.micStable + 1);
    else this.micStable = 0;
    if (this.playing && this.phase === "done" && this.q >= 0 && !this.flight && !this.hitJump && focus && !focus.rest && !this.hits.has(index) && this.micStable >= 2) {
      if (this.accept(index, now, "mic")) this.micStable = 0;
    } else if (!match.ok && expected != null) {
      this.message = `🎙 Nghe ${solfegeNameOctave(midi)} · cần ${solfegeNameOctave(expected)}`;
    }
    return { ...match, expected };
  }

  /** Bấm phím ảo (hoặc nốt trên bản nhạc). Bấm khi chưa chạy thì bắt đầu ngay, bỏ phần khởi động. */
  press(midi: number, origin: "piano" | "score", now: number): boolean {
    if (!this.playing) {
      if (this.finished) this.reset();
      this.playing = true;
      if (this.phase === "idle") {
        this.phase = "done";
        this.q = 0;
        this.currentIndex = -1;
      }
    }
    if (this.phase === "launch" || this.phase === "count") {
      this.phase = "done";
      this.q = 0;
      this.currentIndex = -1;
      this.micStable = 0;
    }
    if (this.q < 0 || this.flight || this.hitJump) return false;
    const i = this.currentIndexAt();
    const n = this.notes[i];
    if (!n || n.rest || n.midi == null) return false;
    if (Math.abs(midi - (n.midi + this.transpose)) > 0.65) {
      this.sounds.push({ kind: "wrong" });
      this.message = `Sai nốt · cần ${solfegeNameOctave(n.midi + this.transpose)}`;
      return false;
    }
    return this.accept(i, now, origin);
  }
}
