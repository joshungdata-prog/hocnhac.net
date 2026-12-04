/**
 * Âm thanh của Band Studio: trống (mẫu thật, thiếu thì tổng hợp), bass, hợp âm đệm, các bè tổng phổ.
 * Phần tổng hợp port từ band/index.js bản cũ; chạy được cả trên AudioContext và OfflineAudioContext (xuất WAV).
 */
import type { BandEvents, BandPart, DrumKey } from "@hocnhac/music-engine";
import type { DrumSampler } from "@/components/lesson/drum/sampler";

export const BUSES = ["drums", "bass", "comp", "parts", "beat", "vocal", "voice", "click"] as const;
export type BusKey = (typeof BUSES)[number];
export type Buses = Record<BusKey, GainNode> & { master: GainNode };

const NOISE = new WeakMap<BaseAudioContext, AudioBuffer>();
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
function noiseBuf(c: BaseAudioContext) {
  let b = NOISE.get(c);
  if (!b) {
    const n = Math.floor(c.sampleRate * 1.6);
    b = c.createBuffer(1, n, c.sampleRate);
    const a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    NOISE.set(c, b);
  }
  return b;
}
function envG(c: BaseAudioContext, d: AudioNode, t: number, peak: number, dec: number, atk = 0.002) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
  g.connect(d);
  return g;
}
function osc(c: BaseAudioContext, type: OscillatorType, f: number, t: number, stop: number, out: AudioNode) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.connect(out);
  o.start(t);
  o.stop(stop);
  return o;
}
function nz(c: BaseAudioContext, t: number, stop: number, out: AudioNode) {
  const s = c.createBufferSource();
  s.buffer = noiseBuf(c);
  s.loop = true;
  s.connect(out);
  s.start(t);
  s.stop(stop);
}
function filt(c: BaseAudioContext, type: BiquadFilterType, f: number, q: number, out: AudioNode) {
  const x = c.createBiquadFilter();
  x.type = type;
  x.frequency.value = f;
  if (q) x.Q.value = q;
  x.connect(out);
  return x;
}

type DrumFn = (c: BaseAudioContext, d: AudioNode, t: number, v: number, f?: number) => void;
const SYNTH_DRUM: Record<string, DrumFn> = {
  k(c, d, t, v) { osc(c, "sine", 150, t, t + 0.45, envG(c, d, t, v, 0.42)).frequency.exponentialRampToValueAtTime(46, t + 0.14); },
  s(c, d, t, v) { nz(c, t, t + 0.22, filt(c, "bandpass", 1900, 0.7, envG(c, d, t, v * 0.85, 0.2))); osc(c, "triangle", 190, t, t + 0.14, envG(c, d, t, v * 0.5, 0.12)); },
  x(c, d, t, v) { nz(c, t, t + 0.07, filt(c, "bandpass", 2600, 2, envG(c, d, t, v * 0.5, 0.06))); osc(c, "sine", 820, t, t + 0.05, envG(c, d, t, v * 0.4, 0.04)); },
  h(c, d, t, v) { nz(c, t, t + 0.06, filt(c, "highpass", 7500, 0, envG(c, d, t, v * 0.5, 0.05))); },
  o(c, d, t, v) { nz(c, t, t + 0.3, filt(c, "highpass", 7000, 0, envG(c, d, t, v * 0.5, 0.28))); },
  c(c, d, t, v) { nz(c, t, t + 1.6, filt(c, "highpass", 4500, 0, envG(c, d, t, v * 0.55, 1.5))); },
  t(c, d, t, v, f) { const fr = f || 130; osc(c, "sine", fr, t, t + 0.3, envG(c, d, t, v, 0.28)).frequency.exponentialRampToValueAtTime(fr * 0.6, t + 0.2); },
};
/** Ký hiệu trống của Band → tên mẫu trong bộ trống thật. */
function drumName(k: string, f?: number): DrumKey | null {
  switch (k) {
    case "k": return "kick";
    case "s": return "snare";
    case "x": return "sidestick";
    case "h": return "hh";
    case "o": return "hhopen";
    case "c": return "crash";
    case "t": return (f ?? 130) >= 170 ? "tom1" : (f ?? 130) >= 130 ? "tom2" : "floor";
    default: return null;
  }
}

function bassNote(c: BaseAudioContext, d: AudioNode, t: number, dur: number, m: number, v0: number) {
  const v = v0 * 0.26, f = mtof(m), g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.012);
  g.gain.setValueAtTime(v * 0.8, t + Math.max(0.02, dur - 0.08));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
  g.connect(d);
  const lp = filt(c, "lowpass", 800, 0, g);
  osc(c, "triangle", f, t, t + dur + 0.05, lp);
  const g2 = c.createGain();
  g2.gain.value = 0.3;
  g2.connect(lp);
  osc(c, "sine", f * 2, t, t + dur + 0.05, g2);
}
function padChord(c: BaseAudioContext, d: AudioNode, t: number, dur: number, notes: number[], v: number) {
  const k = (1.6 * v) / Math.sqrt(notes.length);
  for (const m of notes) {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(k * 0.5, t + 0.1);
    g.gain.setValueAtTime(k * 0.45, t + Math.max(0.12, dur - 0.12));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
    g.connect(d);
    const lp = filt(c, "lowpass", 1700, 0, g);
    osc(c, "triangle", mtof(m), t, t + dur + 0.3, lp).detune.value = -5;
    osc(c, "triangle", mtof(m), t, t + dur + 0.3, lp).detune.value = 5;
  }
}
function pluckChord(c: BaseAudioContext, d: AudioNode, t: number, dur: number, notes: number[], v: number) {
  const k = (1.6 * v) / Math.sqrt(notes.length);
  notes.forEach((m, i) => {
    const tt = t + i * 0.011, len = Math.min(1.2, Math.max(0.25, dur * 1.6));
    const lp = filt(c, "lowpass", 3000, 0, envG(c, d, tt, k * 0.6, len, 0.004));
    lp.frequency.setValueAtTime(3200, tt);
    lp.frequency.exponentialRampToValueAtTime(700, tt + len);
    osc(c, "sawtooth", mtof(m), tt, tt + len + 0.05, lp);
    const g2 = c.createGain();
    g2.gain.value = 0.5;
    g2.connect(lp);
    osc(c, "triangle", mtof(m), tt, tt + len + 0.05, g2);
  });
}
function partNote(c: BaseAudioContext, d: AudioNode, t: number, dur: number, midi: number, kind: string, v: number) {
  const f = mtof(midi);
  if (kind === "piano" || kind === "perc") {
    const len = Math.min(2.2, dur + 0.5);
    const lp = filt(c, "lowpass", 3500, 0, envG(c, d, t, v * 0.8, len, 0.004));
    osc(c, "triangle", f, t, t + len + 0.05, lp);
    const g2 = c.createGain();
    g2.gain.value = 0.35;
    g2.connect(lp);
    osc(c, "sine", f * 2, t, t + len + 0.05, g2);
    return;
  }
  const g = c.createGain();
  const atk = kind === "strings" ? 0.12 : kind === "brass" ? 0.045 : 0.05;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v * 0.7, t + atk);
  g.gain.setValueAtTime(v * 0.6, t + Math.max(atk, dur - 0.06));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
  g.connect(d);
  if (kind === "brass") {
    const lp = filt(c, "lowpass", 1300, 1, g);
    lp.frequency.setValueAtTime(600, t);
    lp.frequency.linearRampToValueAtTime(2600, t + 0.07);
    osc(c, "sawtooth", f, t, t + dur + 0.1, lp);
  } else if (kind === "bass") osc(c, "triangle", f, t, t + dur + 0.1, filt(c, "lowpass", 800, 0, g));
  else if (kind === "strings") {
    const lp = filt(c, "lowpass", 2200, 0, g);
    osc(c, "sawtooth", f, t, t + dur + 0.1, lp).detune.value = -7;
    osc(c, "sawtooth", f, t, t + dur + 0.1, lp).detune.value = 7;
  } else {
    const o = osc(c, kind === "flute" ? "sine" : "triangle", f, t, t + dur + 0.1, g);
    const l = c.createOscillator();
    l.frequency.value = 5.2;
    const lg = c.createGain();
    lg.gain.value = kind === "voice" ? 9 : 4;
    l.connect(lg);
    lg.connect(o.detune);
    l.start(t);
    l.stop(t + dur + 0.1);
  }
}

export function clickAt(c: BaseAudioContext, d: AudioNode, t: number, accent: boolean, v: number) {
  osc(c, "square", accent ? 1500 : 1000, t, t + 0.05, envG(c, d, t, v * (accent ? 1 : 0.6), 0.05));
}

/** Tổng 0,5 + limiter như bản cũ; mỗi lần phát dùng một bộ bus mới để dừng là tắt hẳn. */
export function makeBuses(c: BaseAudioContext, dest: AudioNode): Buses {
  const master = c.createGain();
  master.gain.value = 0.5;
  const lim = c.createDynamicsCompressor();
  lim.threshold.value = -14;
  lim.knee.value = 10;
  lim.ratio.value = 8;
  lim.attack.value = 0.003;
  lim.release.value = 0.18;
  master.connect(lim);
  lim.connect(dest);
  const b = { master } as Buses;
  for (const k of BUSES) {
    const g = c.createGain();
    g.connect(master);
    b[k] = g;
  }
  return b;
}

export type FlatEvent =
  | { t: number; type: "drum"; k: string; v: number; f?: number }
  | { t: number; type: "bass"; d: number; midi: number; v: number }
  | { t: number; type: "comp"; d: number; notes: number[]; v: number; pad?: boolean }
  | { t: number; type: "part"; d: number; midi: number; kind: string }
  | { t: number; type: "click"; a: boolean };

/** Gộp sự kiện thành một danh sách theo thời gian (để lập lịch dần, không hẹn cả bài một lúc). */
export function flattenEvents(ev: BandEvents, parts: BandPart[], partsOn: Record<string, boolean>, click: boolean, generated = true): FlatEvent[] {
  const out: FlatEvent[] = [];
  if (generated) {
    for (const h of ev.drums) out.push({ t: h.t, type: "drum", k: h.k, v: h.v, f: h.f });
    for (const n of ev.bass) out.push({ t: n.t, type: "bass", d: n.d, midi: n.midi, v: n.v });
    for (const n of ev.comp) out.push({ t: n.t, type: "comp", d: n.d, notes: n.notes, v: n.v, pad: n.pad });
  }
  for (const p of parts) if (partsOn[p.id]) for (const n of ev.parts[p.id] ?? []) out.push({ t: n.t, type: "part", d: n.d, midi: n.midi, kind: p.kind });
  if (click) for (const c of ev.clicks) out.push({ t: c.t, type: "click", a: c.a });
  return out.sort((a, b) => a.t - b.t);
}

export function playEvent(c: BaseAudioContext, b: Buses, e: FlatEvent, t: number, drums: DrumSampler | null) {
  switch (e.type) {
    case "drum": {
      const name = drumName(e.k, e.f);
      if (drums && name && drums.play(name, Math.round(Math.min(1, e.v) * 120), t)) return;
      SYNTH_DRUM[e.k]?.(c, b.drums, t, e.v, e.f);
      return;
    }
    case "bass": return bassNote(c, b.bass, t, e.d, e.midi, e.v);
    case "comp": return e.pad ? padChord(c, b.comp, t, e.d, e.notes, e.v) : pluckChord(c, b.comp, t, e.d, e.notes, e.v);
    case "part": return partNote(c, b.parts, t, e.d, e.midi, e.kind, 0.5);
    case "click": return clickAt(c, b.click, t, e.a, 0.9);
  }
}
