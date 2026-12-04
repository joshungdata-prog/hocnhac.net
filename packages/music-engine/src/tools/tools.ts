/**
 * Hàm thuần cho các công cụ miễn phí: đo BPM bằng gõ, dò cao độ (tuner), tên nốt và lịch metronome.
 * Không đụng tới Web Audio để test được bằng Node.
 */

const SOLFEGE = ["Đô", "Đô#", "Rê", "Rê#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];
const LETTERS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export interface NoteInfo {
  midi: number;
  /** Tên chữ, ví dụ "A4", "C#5". */
  name: string;
  /** Tên Đô Rê Mi, ví dụ "La", "Đô#". */
  solfege: string;
  octave: number;
  /** Lệch so với nốt gần nhất, −50…+50 cent. */
  cents: number;
  /** Tần số chuẩn của nốt gần nhất. */
  target: number;
}

export function midiToFreq(midi: number, a4 = 440) {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function midiName(midi: number) {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  const octave = Math.floor(Math.round(midi) / 12) - 1;
  return { name: `${LETTERS[pc]}${octave}`, solfege: SOLFEGE[pc], octave, letter: LETTERS[pc] };
}

export function freqToNote(freq: number, a4 = 440): NoteInfo | null {
  if (!(freq > 0) || !isFinite(freq)) return null;
  const exact = 69 + 12 * Math.log2(freq / a4);
  const midi = Math.round(exact);
  const n = midiName(midi);
  return { midi, name: n.name, solfege: n.solfege, octave: n.octave, cents: Math.round((exact - midi) * 100), target: midiToFreq(midi, a4) };
}

/**
 * Dò cao độ theo YIN (de Cheveigné & Kawahara 2002) trên một khung mẫu mono.
 * Trả về tần số (Hz) và độ tin cậy 0…1, hoặc null nếu quá nhỏ tiếng hoặc không rõ cao độ.
 */
export function detectPitch(
  buf: ArrayLike<number>, sampleRate: number,
  opts: { minFreq?: number; maxFreq?: number; threshold?: number; minRms?: number } = {},
): { freq: number; clarity: number } | null {
  const minFreq = opts.minFreq ?? 50;
  const maxFreq = opts.maxFreq ?? 1500;
  const threshold = opts.threshold ?? 0.12;
  const minRms = opts.minRms ?? 0.01;
  const n = buf.length;
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / n);
  if (rms < minRms) return null;
  const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq));
  const tauMax = Math.min(Math.floor(n / 2), Math.ceil(sampleRate / minFreq));
  if (tauMax <= tauMin + 2) return null;
  const d = new Float64Array(tauMax + 1);
  const w = n - tauMax;
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < w; i++) {
      const diff = buf[i] - buf[i + tau];
      s += diff * diff;
    }
    d[tau] = s;
  }
  // Hiệu chuẩn tích lũy (CMNDF).
  const c = new Float64Array(tauMax + 1);
  c[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    run += d[tau];
    c[tau] = run > 0 ? (d[tau] * tau) / run : 1;
  }
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (c[t] < threshold) {
      while (t + 1 <= tauMax && c[t + 1] < c[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) {
    // Không có điểm dưới ngưỡng: lấy cực tiểu toàn cục nếu đủ rõ.
    let best = tauMin;
    for (let t = tauMin; t <= tauMax; t++) if (c[t] < c[best]) best = t;
    if (c[best] > 0.35) return null;
    tau = best;
  }
  // Nội suy parabol quanh cực tiểu cho chính xác dưới mẫu.
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = c[tau - 1], b = c[tau], e = c[tau + 1];
    const den = a + e - 2 * b;
    if (den !== 0) better = tau + (a - e) / (2 * den);
  }
  const freq = sampleRate / better;
  if (freq < minFreq || freq > maxFreq) return null;
  return { freq, clarity: Math.max(0, Math.min(1, 1 - c[tau])) };
}

/**
 * Đo nhịp bằng các lần gõ (mili giây). Khoảng nghỉ dài hơn `resetMs` thì bắt đầu đếm lại.
 * Dùng trung vị các khoảng gần nhất để bỏ qua một lần gõ lệch.
 */
export function tapTempo(times: number[], opts: { resetMs?: number; window?: number } = {}): { bpm: number | null; taps: number[] } {
  const resetMs = opts.resetMs ?? 2000;
  const win = opts.window ?? 8;
  let start = 0;
  for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] > resetMs || times[i] <= times[i - 1]) start = i;
  const taps = times.slice(start).slice(-(win + 1));
  if (taps.length < 2) return { bpm: null, taps };
  const gaps = taps.slice(1).map((t, i) => t - taps[i]).sort((a, b) => a - b);
  const mid = gaps.length >> 1;
  const median = gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
  return { bpm: Math.round((60000 / median) * 10) / 10, taps };
}

export interface MetronomeConfig {
  bpm: number;
  /** Số phách mỗi ô. */
  beats: number;
  /** Chia nhỏ mỗi phách: 1 = đen, 2 = móc đơn, 3 = chùm ba, 4 = móc kép. */
  subdivision: number;
  /** Phách nào gõ mạnh (mặc định phách 1). Mảng chỉ số 0…beats-1. */
  accents?: number[];
}

export interface MetronomeTick {
  /** Thời điểm (giây) tính từ lúc bắt đầu. */
  time: number;
  /** Phách thứ mấy trong ô (0…beats-1). */
  beat: number;
  /** Phần chia trong phách (0 = đầu phách). */
  sub: number;
  /** Số thứ tự ô (0…). */
  bar: number;
  kind: "accent" | "beat" | "sub";
}

/** Tick thứ `index` của metronome (đếm từ 0), để bộ lập lịch hỏi dần theo đồng hồ âm thanh. */
export function metronomeTick(cfg: MetronomeConfig, index: number): MetronomeTick {
  const bpm = Math.max(20, Math.min(400, cfg.bpm));
  const beats = Math.max(1, Math.round(cfg.beats));
  const subdiv = Math.max(1, Math.round(cfg.subdivision));
  const perBar = beats * subdiv;
  const bar = Math.floor(index / perBar);
  const inBar = index - bar * perBar;
  const beat = Math.floor(inBar / subdiv);
  const sub = inBar % subdiv;
  const accents = cfg.accents ?? [0];
  const kind = sub ? "sub" : accents.includes(beat) ? "accent" : "beat";
  return { time: (index * 60) / bpm / subdiv, beat, sub, bar, kind };
}

/** Tên tiếng Việt thường gặp cho khoảng tempo (Largo… Presto). */
export function tempoMarking(bpm: number) {
  const marks: [number, string][] = [
    [40, "Grave"], [60, "Largo"], [66, "Larghetto"], [76, "Adagio"], [108, "Andante"],
    [120, "Moderato"], [156, "Allegro"], [176, "Vivace"], [200, "Presto"],
  ];
  for (const [max, name] of marks) if (bpm < max) return name;
  return "Prestissimo";
}
