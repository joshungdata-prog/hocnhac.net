/**
 * Tiếng kèn cho Học Kèn & Hòa tấu: mỗi bè một bộ tiếng FluidR3_GM (CC BY 3.0, xem public/audio/brass/ATTRIBUTION.txt)
 * và một đường âm lượng riêng cho mixer. Bè bộ gõ dùng bộ trống Standard của module Học trống.
 * Mẫu tải theo từng nốt khi cần; nốt ngoài tầm có sẵn thì lấy mẫu gần nhất và đổi tốc độ phát.
 */
import type { BrassPreset, Instrument, PlayNote, ReadNote } from "@hocnhac/music-engine";
import { DrumSampler } from "../drum/sampler";
import type { VoiceReader } from "./reader";

/** Tầm nốt có file mẫu của từng bộ tiếng (khớp thư mục public/audio/brass/<preset>/<midi>.mp3). */
export const SAMPLE_RANGE: Record<Exclude<BrassPreset, "percussion">, [number, number]> = {
  trumpet: [50, 86], trombone: [36, 77], tuba: [24, 62], french_horn: [36, 79], alto_sax: [46, 83], tenor_sax: [40, 77], clarinet: [46, 94], flute: [58, 98],
};
const LEVEL: Partial<Record<BrassPreset, number>> = { tuba: 1.15, trombone: 1, french_horn: 1.05, flute: 0.85 };

export class BrassSampler implements Instrument {
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private voices = new Set<{ src: AudioBufferSourceNode; gain: GainNode }>();
  private buses: GainNode[] = [];
  private drums: DrumSampler | null = null;
  readonly output: GainNode;
  /** Đọc nhạc: khi bật, bè kèn hát tên nốt thay cho tiếng kèn. */
  reading: { reader: VoiceReader; notes: Map<number, ReadNote>; voices: () => number } | null = null;
  /** Báo khi một nốt được hẹn vang (để phần hình sáng phím/van đúng lúc). */
  onScheduled?: (note: PlayNote, when: number) => void;

  constructor(private ctx: AudioContext, private presets: BrassPreset[], private base = "/audio/brass/") {
    this.output = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = 2;
    comp.attack.value = 0.008;
    comp.release.value = 0.25;
    this.output.connect(comp);
    comp.connect(ctx.destination);
    this.buses = presets.map(() => {
      const g = ctx.createGain();
      g.connect(this.output);
      return g;
    });
    const drumPart = presets.indexOf("percussion");
    if (drumPart >= 0) {
      this.drums = new DrumSampler(ctx, "/audio/drum-standard/", this.buses[drumPart]);
      void this.drums.load();
    }
  }

  /** Mẫu sẽ dùng cho một nốt: file gần nhất trong tầm có sẵn và tỉ lệ đổi tốc độ. */
  private anchor(preset: Exclude<BrassPreset, "percussion">, midi: number) {
    const [lo, hi] = SAMPLE_RANGE[preset];
    const file = Math.max(lo, Math.min(hi, Math.round(midi)));
    return { key: `${preset}/${file}`, rate: 2 ** ((midi - file) / 12) };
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

  /** Tải trước mẫu cho các nốt sắp phát (gọi trước khi bấm Phát để khỏi hụt tiếng đầu). */
  preload(notes: PlayNote[]): Promise<unknown> {
    const keys = new Set<string>();
    for (const n of notes) {
      const preset = this.presets[n.part];
      if (!preset || preset === "percussion") continue;
      keys.add(this.anchor(preset, n.midi).key);
    }
    return Promise.all([...keys].map((k) => this.load(k)));
  }

  /** Đường âm lượng của một bè (để giọng đọc đi qua cùng mixer). */
  busOf(part: number): AudioNode {
    return this.buses[part] ?? this.output;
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
    const { key, rate } = this.anchor(preset, midi);
    const buf = this.buffers.get(key);
    if (!buf) {
      // Chưa tải kịp: tải cho lần sau, nốt này im (không phát trễ làm lệch nhịp).
      void this.load(key);
      return;
    }
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const start = Math.max(ctx.currentTime, when);
    const peak = Math.max(0.05, Math.min(1, velocity)) * (LEVEL[preset] ?? 1) * 0.9;
    const end = start + Math.max(0.08, duration * 0.96);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.012);
    gain.gain.setValueAtTime(peak, end);
    gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.09);
    src.connect(gain);
    gain.connect(this.buses[part] ?? this.output);
    src.start(start);
    src.stop(end + 0.12);
    const v = { src, gain };
    this.voices.add(v);
    src.onended = () => {
      this.voices.delete(v);
      try {
        gain.disconnect();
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
