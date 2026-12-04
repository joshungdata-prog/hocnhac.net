import type { PlayNote } from "../types";

// Piano mẫu Salamander Grand (CC BY 3.0), 30 mẫu cách nhau 3 nửa cung từ A0 tới C8.
// Cùng bộ file và cách chỉnh âm sắc với trình phát V10.14F.

const NAMES = ["A", "C", "Ds", "Fs"];
const ANCHORS = Array.from({ length: 30 }, (_, i) => {
  const midi = 21 + i * 3;
  const n = NAMES[i % 4];
  const octave = n === "A" ? Math.floor(i / 4) : Math.floor(i / 4) + 1;
  return { midi, file: `${n}${octave}.mp3` };
});

export interface Instrument {
  /** Hẹn một nốt vang tại thời điểm `when` (giây của AudioContext). `note` cho biết nốt thuộc bè nào. */
  noteAt(midi: number, when: number, duration: number, velocity?: number, note?: PlayNote): void;
  /** Tắt ngay mọi nốt đang vang hoặc đã hẹn. */
  stopAll(): void;
}

export class PianoSampler implements Instrument {
  private buffers = new Map<number, AudioBuffer>();
  private loading = new Map<number, Promise<AudioBuffer | null>>();
  private voices = new Set<{ src: AudioScheduledSourceNode; gain: GainNode }>();
  readonly output: GainNode;

  constructor(private ctx: BaseAudioContext, private baseUrl: string, destination: AudioNode = ctx.destination) {
    this.output = ctx.createGain();
    this.output.gain.value = 0.8;
    const low = ctx.createBiquadFilter();
    low.type = "lowshelf";
    low.frequency.value = 145;
    low.gain.value = 1.5;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -8;
    comp.knee.value = 12;
    comp.ratio.value = 1.55;
    comp.attack.value = 0.006;
    comp.release.value = 0.22;
    this.output.connect(low);
    low.connect(comp);
    comp.connect(destination);
  }

  private nearest(midi: number) {
    return ANCHORS.reduce((a, b) => (Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a), ANCHORS[0]);
  }

  private load(anchor: (typeof ANCHORS)[number]): Promise<AudioBuffer | null> {
    const have = this.buffers.get(anchor.midi);
    if (have) return Promise.resolve(have);
    const pending = this.loading.get(anchor.midi);
    if (pending) return pending;
    const p = fetch(this.baseUrl.replace(/\/?$/, "/") + anchor.file)
      .then((r) => {
        if (!r.ok) throw new Error(`Không tải được mẫu ${anchor.file}`);
        return r.arrayBuffer();
      })
      .then((ab) => this.ctx.decodeAudioData(ab))
      .then((b) => {
        this.buffers.set(anchor.midi, b);
        return b;
      })
      .catch(() => null)
      .finally(() => this.loading.delete(anchor.midi));
    this.loading.set(anchor.midi, p);
    return p;
  }

  /** Tải trước các mẫu cần cho danh sách nốt (hoặc cả bộ nếu không truyền). */
  async preload(midis?: Iterable<number>): Promise<void> {
    const anchors = midis ? [...new Set([...midis].map((m) => this.nearest(m)))] : ANCHORS;
    await Promise.all(anchors.map((a) => this.load(a)));
  }

  /** Hẹn một nốt; trả về tay cầm để nhả sớm (piano ảo: nhả phím thì tắt tiếng). */
  noteAt(midi: number, when: number, duration: number, velocity = 0.8): { release(at?: number): void } {
    const ctx = this.ctx;
    const t = Math.max(ctx.currentTime + 0.001, when);
    const anchor = this.nearest(midi);
    const buf = this.buffers.get(anchor.midi);
    const vel = Math.max(0.18, Math.min(1, velocity));
    const gain = ctx.createGain();
    let src: AudioScheduledSourceNode;
    let end: number;
    if (buf) {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      const rate = Math.pow(2, (midi - anchor.midi) / 12);
      s.playbackRate.setValueAtTime(rate, t);
      const tone = ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.Q.value = 0.12;
      tone.frequency.setValueAtTime(7200 + vel * 5000, t);
      const peak = Math.max(0.035, Math.min(0.72, 0.08 + vel * 0.57));
      const natural = buf.duration / Math.max(0.35, rate);
      const release = t + Math.min(Math.max(0.07, duration), Math.max(0.1, natural - 0.18));
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.0045);
      gain.gain.setValueAtTime(peak, Math.max(t + 0.006, release));
      gain.gain.exponentialRampToValueAtTime(0.0001, release + 0.22);
      s.connect(tone);
      tone.connect(gain);
      end = Math.min(t + natural + 0.03, release + 0.26);
      src = s;
    } else {
      // Mẫu chưa tải xong: dùng âm tổng hợp đơn giản để không mất nốt.
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), t);
      const rel = t + Math.max(0.08, duration);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.05 + vel * 0.2, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, rel + 0.22);
      o.connect(gain);
      end = rel + 0.26;
      src = o;
      void this.load(anchor);
    }
    gain.connect(this.output);
    const voice = { src, gain };
    this.voices.add(voice);
    src.onended = () => {
      this.voices.delete(voice);
      gain.disconnect();
    };
    src.start(t);
    src.stop(end);
    return {
      release: (at?: number) => {
        const r = Math.max(t + 0.01, at ?? ctx.currentTime);
        if (r >= end - 0.05) return;
        try {
          gain.gain.cancelScheduledValues(r);
          gain.gain.setTargetAtTime(0.0001, r, 0.07);
          src.stop(r + 0.45);
        } catch {
          /* nốt đã dừng */
        }
      },
    };
  }

  stopAll(): void {
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      try {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setTargetAtTime(0.0001, now, 0.015);
        v.src.stop(now + 0.08);
      } catch {
        /* nốt đã dừng */
      }
    }
    this.voices.clear();
  }
}

/** Tiếng gõ metronome: phách mạnh cao hơn. */
export function click(ctx: BaseAudioContext, when: number, accent: boolean, destination: AudioNode = ctx.destination) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = accent ? 1760 : 1175;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  o.connect(g);
  g.connect(destination);
  o.start(when);
  o.stop(when + 0.06);
}
