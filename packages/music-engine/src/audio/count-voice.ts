/**
 * Giọng đếm vào ("one, two, three… and"), chuyển từ assets/hn-count.js của bản V10.14F.
 * File giọng: Piper + mô hình en-us-libritts-high (CC BY 4.0), mỗi từ có 4 bản nói nhanh dần.
 */

export const COUNT_WORDS = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen".split(" ");
const SUFFIXES = ["", "-fast", "-veryfast", "-ultrafast"];

/** Một nhịp đếm, tính theo phách viết (offset 0 = đầu ô đếm thứ nhất). */
export interface CountHit {
  offset: number;
  /** Số được đọc (1…16); null = "and". */
  number: number | null;
  accent: boolean;
  subdivision: boolean;
  /** Độ dài khoảng đếm, theo phách viết. */
  span: number;
}

/**
 * Kế hoạch đếm vào 2 ô nhịp, giống hệt bản cũ (HNCount.plan):
 * - Nhịp đơn (2/4, 3/4, 4/4…): ô 1 "one two three four", ô 2 "one and two and…".
 * - 6/8, 9/8, 12/8 chậm: cả 2 ô đếm 1…6. 6/8 nhanh (phách viết < 0,25 s): ô 1 "one, two", ô 2 đếm 1…6.
 * - Nhịp x/8 khác (5/8, 7/8): đếm theo móc đơn, không chèn "and".
 */
export function countInPlan(beatsIn: number, beatTypeIn: number, unitSec: number): { beats: number; hits: CountHit[] } {
  const beats = Math.max(1, Math.min(16, Math.round(Number(beatsIn) || 4)));
  const beatType = Math.max(1, Number(beatTypeIn) || 4);
  const hits: CountHit[] = [];
  const add = (offset: number, n: number, accent: boolean, sub: boolean, span: number) =>
    hits.push({ offset, number: sub ? null : n, accent, subdivision: sub, span });
  const compound = beatType >= 8 && beats >= 6 && beats % 3 === 0;
  if (compound) {
    const groups = beats / 3;
    if ((Number(unitSec) || 0.4) < 0.25) for (let g = 0; g < groups; g++) add(g * 3, g + 1, g === 0, false, 3);
    else for (let i = 0; i < beats; i++) add(i, i + 1, i % 3 === 0, false, 1);
    for (let i = 0; i < beats; i++) add(beats + i, i + 1, i % 3 === 0, false, 1);
  } else {
    for (let i = 0; i < beats; i++) add(i, i + 1, i === 0, false, 1);
    const noAnd = beatType >= 8;
    for (let i = 0; i < beats; i++) {
      add(beats + i, i + 1, i === 0, false, noAnd ? 1 : 0.5);
      if (!noAnd) add(beats + i + 0.5, 0, false, true, 0.5);
    }
  }
  return { beats, hits };
}

export interface SoundHandle {
  stop(when?: number): void;
  end: number;
}

/** Tải và phát các từ đếm. Thiếu file thì im lặng (vẫn còn tiếng gõ đếm). */
export class CountVoice {
  private buffers = new Map<string, AudioBuffer | null>();
  private loading: Promise<boolean> | null = null;

  constructor(private ctx: BaseAudioContext, private baseUrl: string, private fetcher: typeof fetch = (...a) => fetch(...a)) {}

  /** Tải one…sixteen và "and" (bản thường trước, bản nói nhanh tải nền sau). */
  load(): Promise<boolean> {
    if (this.loading) return this.loading;
    const words = [...COUNT_WORDS, "and"];
    const main = Promise.all(words.map((w) => this.fetchWord(w)));
    this.loading = main.then(() => {
      void Promise.all(words.flatMap((w) => SUFFIXES.slice(1).map((s) => this.fetchWord(w + s))));
      return words.every((w) => this.buffers.get(w));
    });
    return this.loading;
  }

  get ready() {
    return !!this.buffers.get("one");
  }

  private async fetchWord(name: string) {
    if (this.buffers.has(name)) return;
    this.buffers.set(name, null);
    try {
      const r = await this.fetcher(`${this.baseUrl}${name}.wav`, { cache: "force-cache" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const ab = await r.arrayBuffer();
      const buf = await new Promise<AudioBuffer>((res, rej) => {
        const p = this.ctx.decodeAudioData(ab, res, rej);
        if (p && typeof p.then === "function") p.then(res, rej);
      });
      this.buffers.set(name, buf);
    } catch {
      this.buffers.set(name, null);
    }
  }

  /**
   * Chọn MỘT bản nói cho cả lần đếm (cùng tốc độ cho mọi chữ, kể cả "and"), để giọng đều và rõ:
   * bản chậm nhất mà mọi chữ đều nói trọn trong khoảng của nó. Nếu tempo quá nhanh thì dùng bản
   * nhanh nhất và chỉ tăng tốc rất ít (tối đa 1,12 lần) để giọng không bị méo.
   */
  chooseVariant(items: { word: string; slot: number }[]): { suffix: string; rate: number } | null {
    let fallback: { suffix: string; rate: number } | null = null;
    for (const suffix of SUFFIXES) {
      let need = 0;
      let ok = true;
      for (const it of items) {
        const b = this.buffers.get(it.word + suffix);
        if (!b) {
          ok = false;
          break;
        }
        need = Math.max(need, b.duration / Math.max(0.05, it.slot));
      }
      if (!ok) continue;
      if (need <= 1) return { suffix, rate: 1 };
      // Không tăng tốc (đổi cao độ làm giọng khác đi): dùng bản nhanh nhất, chữ dài sẽ được cắt gọn.
      fallback = { suffix, rate: 1 };
    }
    return fallback;
  }

  static wordFor(word: number | "and") {
    return word === "and" ? "and" : COUNT_WORDS[Math.max(0, Math.min(15, Math.round(word) - 1))];
  }

  /** Đọc một số (1…16) hoặc "and" lúc `when` bằng bản nói đã chọn. */
  say(
    when: number, word: number | "and", variant: { suffix: string; rate: number }, gain = 1,
    maxDur = Infinity, destination: AudioNode = this.ctx.destination,
  ): SoundHandle | null {
    const w = CountVoice.wordFor(word);
    const buffer = this.buffers.get(w + variant.suffix) ?? this.buffers.get(w);
    if (!buffer) return null;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = variant.rate;
    // Chữ dài hơn khoảng của nó thì cắt gọn (vuốt nhỏ) ngay trước chữ kế tiếp, không chồng tiếng.
    const dur = Math.min(buffer.duration / variant.rate, Math.max(0.08, maxDur));
    g.gain.setValueAtTime(gain, when);
    g.gain.setValueAtTime(gain, when + Math.max(0, dur - 0.03));
    g.gain.linearRampToValueAtTime(0, when + dur);
    src.connect(g);
    g.connect(destination);
    src.start(when);
    src.stop(when + dur + 0.01);
    return {
      end: when + dur,
      stop: (t?: number) => {
        try {
          src.stop(t ?? 0);
        } catch {
          /* đã dừng */
        }
      },
    };
  }
}

/**
 * Tiếng gõ đếm vào: hai que gỗ (claves) gõ vào nhau, khác tiếng metronome khi đang phát (như bản cũ).
 */
export function woodClick(ctx: BaseAudioContext, when: number, level: number, destination: AudioNode = ctx.destination): SoundHandle {
  const nodes: AudioScheduledSourceNode[] = [];
  const hit = (t: number, freq: number, lv: number, dur: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.0018));
    noise.buffer = buf;
    o.type = "triangle";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(lv, t + 0.0006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    noise.connect(g);
    g.connect(destination);
    o.start(t);
    noise.start(t);
    o.stop(t + dur + 0.005);
    noise.stop(t + dur + 0.005);
    nodes.push(o, noise);
  };
  hit(when, 1180, level, 0.026);
  hit(when + 0.01, 860, level * 0.82, 0.022);
  return {
    end: when + 0.04,
    stop: (t?: number) => {
      for (const n of nodes) {
        try {
          n.stop(t ?? 0);
        } catch {
          /* đã dừng */
        }
      }
    },
  };
}
