/**
 * Tiếng kèn cho Học Kèn & Hòa tấu. Ba bộ tiếng kèn của ba "hãng" khác nhau (đều có giấy phép, xem ATTRIBUTION.txt):
 * FluidR3_GM (public/audio/brass, CC BY 3.0), Musyng Kite (public/audio/brass-mk) và FatBoy (public/audio/brass-fb)
 * (CC BY-SA 3.0, file giữ nguyên). Bè bộ gõ dùng bộ trống của module Học trống.
 * Mẫu tải theo từng nốt khi cần; nốt ngoài tầm có sẵn thì lấy mẫu gần nhất và đổi tốc độ phát.
 *
 * Dàn kèn đông người: mỗi người thổi là một cây kèn khác hãng (xoay vòng ba bộ tiếng, xen mẫu nốt kề bên) và một
 * cách thổi riêng (tròn, sáng, hơi, thẳng: khác attack, màu tiếng, rung hơi, vào nốt hơi luyến từ dưới lên), lệch
 * cao độ vài cent và thời điểm vài chục mili giây, ngồi trải quanh vị trí của bè trên sân khấu. Dàn đông thì thêm
 * một lớp "brass section" mỏng cho tiếng dày. Cả dàn đi qua chuỗi hoà âm (bão hoà nhẹ, nhấn thân kèn, cắt chói)
 * rồi vào không gian hội trường dùng chung (components/lesson/audio/space.ts).
 */
import type { BrassPreset, Instrument, PlayNote, ReadNote } from "@hocnhac/music-engine";
import { DrumSampler } from "../drum/sampler";
import { hash, makeSpace, softClip } from "../audio/space";
import type { VoiceReader } from "./reader";

type Pitched = Exclude<BrassPreset, "percussion">;
/** Tầm nốt có file mẫu của từng bộ tiếng (khớp thư mục public/audio/<bank>/<preset>/<midi>.mp3, cả ba bộ). */
export const SAMPLE_RANGE: Record<Pitched, [number, number]> = {
  trumpet: [50, 86], trombone: [36, 77], tuba: [24, 62], french_horn: [36, 79], alto_sax: [46, 83], tenor_sax: [40, 77], clarinet: [46, 94], flute: [58, 98],
};
const SECTION_RANGE: [number, number] = [36, 84];
/** Ba bộ tiếng ("hãng kèn"); người thổi solo dùng bộ đầu. */
const BANKS = ["brass", "brass-mk", "brass-fb"] as const;
/** Bù độ lớn giữa các bộ tiếng cho đều nhau. */
const BANK_LEVEL = [1, 0.85, 0.9];
const LEVEL: Partial<Record<BrassPreset, number>> = { tuba: 1.15, trombone: 1, french_horn: 1.05, flute: 0.85 };
/** Vị trí ngồi của từng bè trên sân khấu (trái -1 … phải 1) và độ trải của tốp. Bè trầm ngồi gần giữa. */
const SEAT: Partial<Record<BrassPreset, [number, number]>> = {
  trumpet: [0.22, 0.75], trombone: [-0.2, 0.6], french_horn: [-0.45, 0.45], tuba: [0.08, 0.25], alto_sax: [-0.3, 0.6], tenor_sax: [-0.08, 0.5], clarinet: [-0.35, 0.5], flute: [0.35, 0.45],
};
/** Thanh gạt chung "Độ dày dàn kèn": bè nào đông người hơn (trumpet đông nhất, tuba ít nhất). */
export const ENSEMBLE_WEIGHT: Partial<Record<BrassPreset, number>> = {
  trumpet: 1, trombone: 0.8, alto_sax: 0.8, clarinet: 0.8, tenor_sax: 0.7, french_horn: 0.6, flute: 0.5, tuba: 0.35,
};
/** Số người thổi của một bè theo mức gạt chung 0…10 (0 = mỗi bè một người). */
export function ensemblePlayers(preset: BrassPreset, level: number) {
  if (preset === "percussion" || level <= 0) return 1;
  return Math.max(1, Math.min(12, Math.round(1 + level * 1.1 * (ENSEMBLE_WEIGHT[preset] ?? 0.6))));
}

/** Cách thổi: attack (giây), lọc thấp (Hz), nhấn sáng (dB ở 2,8 kHz), rung hơi (Hz, cent), luyến lên đầu nốt (cent), độ lớn. */
type Style = { attack: number; lp: number; bright: number; vib: [number, number]; scoop: number; level: number };
const STYLES: Style[] = [
  { attack: 0.045, lp: 4200, bright: -1, vib: [5.0, 9], scoop: 0, level: 1 }, // tròn, luyến
  { attack: 0.008, lp: 10000, bright: 4, vib: [0, 0], scoop: -22, level: 0.95 }, // sáng, nhấn
  { attack: 0.03, lp: 6500, bright: 1, vib: [5.7, 13], scoop: 0, level: 0.85 }, // nhiều hơi, rung
  { attack: 0.016, lp: 7000, bright: 2, vib: [0, 0], scoop: -10, level: 0.95 }, // thẳng
];

export class BrassSampler implements Instrument {
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private voices = new Set<{ src: AudioBufferSourceNode; gain: GainNode }>();
  private buses: GainNode[] = [];
  private drums: DrumSampler | null = null;
  private players: number[] = [];
  private room: GainNode;
  private spaceAmount = 0.6;
  private sections: { input: GainNode; air: BiquadFilterNode }[] = [];
  readonly output: GainNode;
  /** Đọc nhạc: khi bật, bè kèn hát tên nốt thay cho tiếng kèn. */
  reading: { reader: VoiceReader; notes: Map<number, ReadNote>; voices: () => number } | null = null;
  /** Báo khi một nốt được hẹn vang (để phần hình sáng phím/van đúng lúc). */
  onScheduled?: (note: PlayNote, when: number) => void;

  constructor(private ctx: AudioContext, private presets: BrassPreset[], private base = "/audio/") {
    this.output = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 2.5;
    comp.attack.value = 0.012;
    comp.release.value = 0.22;
    this.output.connect(comp);
    comp.connect(ctx.destination);
    // Không gian hội trường dùng chung cho mọi bè (vang dài, rộng, ấm).
    const hall = makeSpace(ctx, comp, { seconds: 3.2, predelay: 0.028, dark: 0.6, lowCut: 220 });
    this.room = hall.input;
    // Đường âm lượng từng bè; vang lấy sau đường âm lượng nên kéo bè về 0 thì vang của bè cũng tắt.
    this.buses = presets.map(() => {
      const g = ctx.createGain();
      g.connect(this.output);
      g.connect(this.room);
      return g;
    });
    // Chuỗi hoà âm từng bè: lớp tiếng -> (bão hoà, nhấn thân kèn, cắt chói) -> đường âm lượng của bè.
    this.sections = presets.map((preset, i) => {
      const input = ctx.createGain();
      const drive = ctx.createWaveShaper();
      drive.curve = softClip(1.5);
      drive.oversample = "2x";
      const body = ctx.createBiquadFilter();
      body.type = "peaking";
      body.frequency.value = preset === "tuba" || preset === "trombone" ? 500 : 1100;
      body.Q.value = 0.8;
      body.gain.value = 2.5;
      const air = ctx.createBiquadFilter();
      air.type = "lowpass";
      air.frequency.value = 12000;
      air.Q.value = 0.5;
      input.connect(drive);
      drive.connect(body);
      body.connect(air);
      air.connect(this.buses[i]);
      return { input, air };
    });
    this.applySpace();
    const drumPart = presets.indexOf("percussion");
    if (drumPart >= 0) {
      this.drums = new DrumSampler(ctx, "/audio/drum-standard/", this.buses[drumPart]);
      void this.drums.load();
    }
  }

  /** Mẫu sẽ dùng cho một nốt: file gần nhất trong tầm có sẵn của bộ tiếng `bank` và tỉ lệ đổi tốc độ. */
  private anchor(preset: Pitched | "brass_section", midi: number, shift = 0, bank = 0) {
    const [lo, hi] = preset === "brass_section" ? SECTION_RANGE : SAMPLE_RANGE[preset];
    const file = Math.max(lo, Math.min(hi, Math.round(midi) + shift));
    return { key: `${BANKS[preset === "brass_section" ? 0 : bank]}/${preset}/${file}`, rate: 2 ** ((midi - file) / 12) };
  }

  private load(key: string): Promise<AudioBuffer | null> {
    const have = this.buffers.get(key);
    if (have) return Promise.resolve(have);
    let p = this.loading.get(key);
    if (!p) {
      p = fetch(`${this.base}${key}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
        .then((ab) => this.ctx.decodeAudioData(ab))
        .then((b) => {
          this.buffers.set(key, b);
          return b;
        })
        .catch(() => {
          this.loading.delete(key);
          return null;
        });
      this.loading.set(key, p);
    }
    return p;
  }

  /** Các mẫu một nốt cần, theo số người thổi của bè (người i dùng bộ tiếng i % 3, xen nốt kề bên). */
  private keysFor(preset: Pitched, midi: number, n: number) {
    const keys = [this.anchor(preset, midi).key];
    if (n > 1) {
      for (let i = 1; i < Math.min(n, 6); i++) keys.push(this.anchor(preset, midi, i < 3 ? 0 : i % 2 ? 1 : -1, i % 3).key);
      if (n >= 4 && preset !== "tuba" && preset !== "flute") keys.push(this.anchor("brass_section", midi).key);
    }
    return keys;
  }

  /** Tải trước mẫu cho các nốt sắp phát (gọi trước khi bấm Phát để khỏi hụt tiếng đầu). */
  preload(notes: PlayNote[]): Promise<unknown> {
    const keys = new Set<string>();
    for (const n of notes) {
      const preset = this.presets[n.part];
      if (!preset || preset === "percussion") continue;
      for (const k of this.keysFor(preset, n.midi, this.players[n.part] ?? 1)) keys.add(k);
    }
    return Promise.all([...keys].map((k) => this.load(k)));
  }

  /** Đường âm lượng của một bè (để giọng đọc đi qua cùng mixer). */
  busOf(part: number): AudioNode {
    return this.buses[part] ?? this.output;
  }

  /** Số người thổi cùng bè (1 = solo). Dàn càng đông tiếng càng ấm và không gian càng rộng. */
  setPlayers(part: number, n: number) {
    this.players[part] = Math.max(1, Math.min(12, Math.round(n) || 1));
    const k = this.players[part];
    this.sections[part]?.air.frequency.setTargetAtTime(k > 1 ? Math.max(5200, 8000 - k * 220) : 12000, this.ctx.currentTime, 0.05);
    this.applySpace();
  }

  /** Độ không gian (vang hội trường) 0…1. */
  setSpace(v: number) {
    this.spaceAmount = Math.max(0, Math.min(1, v));
    this.applySpace();
  }
  private applySpace() {
    const most = Math.max(1, ...this.players.filter(Boolean));
    const wet = this.spaceAmount * (0.42 + Math.min(most, 10) * 0.035);
    this.room.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.05);
  }

  setPartVolume(part: number, v: number) {
    this.buses[part]?.gain.setTargetAtTime(Math.max(0, v), this.ctx.currentTime, 0.02);
  }
  setVolume(v: number) {
    this.output.gain.setTargetAtTime(Math.max(0, v), this.ctx.currentTime, 0.02);
  }

  /** Thổi thử một nốt (âm thực) bằng tiếng của bè, như khi chạm vào nốt mẫu. */
  preview(part: number, midi: number, duration = 0.9) {
    this.noteAt(midi, this.ctx.currentTime + 0.02, duration, 0.8, { noteId: -1, part, staff: 0, voice: "1", midi, playTick: 0, durationTicks: 0, grace: false, occurrenceId: "" });
  }

  noteAt(midi: number, when: number, duration: number, velocity = 0.8, note?: PlayNote) {
    const part = note?.part ?? 0;
    const preset = this.presets[part] ?? "trumpet";
    if (note) this.onScheduled?.(note, when);
    if (preset === "percussion") {
      this.drums?.noteAt(midi, when, duration, velocity);
      return;
    }
    const read = this.reading && note ? this.reading.notes.get(note.noteId) : undefined;
    if (read && this.reading) {
      this.reading.reader.play({ ...read, midi }, when, Math.max(0.04, duration * 0.95), this.reading.voices(), velocity * 0.8);
      return;
    }
    const n = this.players[part] ?? 1;
    const main = this.anchor(preset, midi);
    const buf = this.buffers.get(main.key);
    if (!buf) {
      // Chưa tải kịp: tải cho lần sau, nốt này im (không phát trễ làm lệch nhịp).
      for (const k of this.keysFor(preset, midi, n)) void this.load(k);
      return;
    }
    const base = Math.max(this.ctx.currentTime, when);
    const peak = Math.max(0.05, Math.min(1, velocity)) * (LEVEL[preset] ?? 1) * 0.9;
    const [seat, width] = SEAT[preset] ?? [0, 0.5];
    if (n <= 1) {
      this.layer(buf, main.rate, base, duration, peak, part, seat * 0.6, null);
      return;
    }
    // Nhiều người: tổng âm lượng tăng nhẹ (không cộng thẳng); mỗi người một cây kèn, một cách thổi.
    const each = (peak * (1 + 0.14 * Math.log2(n))) / Math.sqrt(n);
    for (let i = 0; i < n; i++) {
      const spread = (i / (n - 1)) * 2 - 1;
      const r1 = hash(midi * 31 + i * 17 + Math.round(base * 1000)) - 0.5; // thay đổi mỗi nốt
      const r2 = hash(i * 101 + part * 13) - 0.5; // cố định theo người: tính cách riêng
      const bank = i % 3;
      // Người thứ 4 trở đi xen mẫu nốt kề bên (đổi tốc độ về đúng cao độ) để không trùng mẫu với người trước.
      const want = this.anchor(preset, midi, i < 3 ? 0 : i % 2 ? 1 : -1, bank);
      const alt = this.buffers.get(want.key);
      if (!alt) void this.load(want.key);
      const b = alt ?? buf, rr = alt ? want.rate : main.rate;
      const style = STYLES[Math.floor(hash(i * 7 + part * 3 + 1) * STYLES.length)];
      const cents = spread * 6 + r1 * 6 + r2 * 5;
      const delay = i === 0 ? 0 : 0.008 + Math.abs(r1) * 0.03 + Math.abs(r2) * 0.015;
      this.layer(b, rr * 2 ** (cents / 1200), base + delay, duration, each * style.level * BANK_LEVEL[alt ? bank : 0] * (0.9 + r1 * 0.2), part,
        Math.max(-1, Math.min(1, seat + spread * width * 0.5)), { style, vibRate: style.vib[0] + r2, vibDepth: style.vib[1] * (1 + r1 * 0.5) });
    }
    // Dàn đông: thêm một lớp brass section mỏng ở giữa cho tiếng dày, đầy.
    if (n >= 4 && preset !== "tuba" && preset !== "flute") {
      const sec = this.anchor("brass_section", midi);
      const sb = this.buffers.get(sec.key);
      if (sb) this.layer(sb, sec.rate, base + 0.012, duration, peak * 0.32 * Math.min(1, n / 8), part, seat * 0.5, { style: STYLES[0], vibRate: 0, vibDepth: 0 });
      else void this.load(sec.key);
    }
  }

  /** Một lớp tiếng (một người thổi). */
  private layer(buf: AudioBuffer, rate: number, start: number, duration: number, peak: number, part: number, pan: number,
    crowd: { style: Style; vibRate: number; vibDepth: number } | null) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const end = start + Math.max(0.08, duration * 0.96);
    const st = crowd?.style;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + (st?.attack ?? 0.012));
    gain.gain.setValueAtTime(peak, end);
    gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.12);
    // Vào nốt luyến nhẹ từ dưới lên (cách thổi "sáng", "thẳng").
    if (st?.scoop) {
      src.detune.setValueAtTime(st.scoop, start);
      src.detune.linearRampToValueAtTime(0, start + 0.06);
    }
    // Rung hơi, vào sau đầu nốt một chút như người thổi thật (chỉ khi nốt đủ dài).
    let lfo: OscillatorNode | null = null;
    if (crowd && crowd.vibDepth > 0 && duration > 0.35) {
      lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = crowd.vibRate;
      depth.gain.setValueAtTime(0, start);
      depth.gain.linearRampToValueAtTime(crowd.vibDepth, start + Math.min(0.5, duration * 0.6));
      lfo.connect(depth);
      depth.connect(src.detune);
      lfo.start(start);
      lfo.stop(end + 0.15);
    }
    // Màu tiếng của người thổi: lọc thấp và nhấn sáng riêng.
    let head: AudioNode = gain;
    const extra: AudioNode[] = [];
    if (st) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = st.lp;
      lp.Q.value = 0.4;
      head.connect(lp);
      head = lp;
      extra.push(lp);
      if (st.bright) {
        const pk = ctx.createBiquadFilter();
        pk.type = "peaking";
        pk.frequency.value = 2800;
        pk.Q.value = 0.9;
        pk.gain.value = st.bright;
        head.connect(pk);
        head = pk;
        extra.push(pk);
      }
    }
    src.connect(gain);
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      head.connect(p);
      head = p;
      extra.push(p);
    }
    head.connect(crowd ? this.sections[part]?.input ?? this.buses[part] ?? this.output : this.buses[part] ?? this.output);
    src.start(start);
    src.stop(end + 0.15);
    const v = { src, gain };
    this.voices.add(v);
    src.onended = () => {
      this.voices.delete(v);
      try {
        gain.disconnect();
        for (const x of extra) x.disconnect();
        lfo?.disconnect();
      } catch {
        /* đã ngắt */
      }
    };
  }

  stopAll() {
    const t = this.ctx.currentTime;
    for (const { src, gain } of this.voices) {
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(0.0001, t, 0.02);
        src.stop(t + 0.08);
      } catch {
        /* đã dừng */
      }
    }
    this.voices.clear();
    this.drums?.stopAll();
    this.reading?.reader.stopAll();
  }
}
