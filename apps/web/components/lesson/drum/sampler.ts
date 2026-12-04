/**
 * Bộ tiếng trống Standard (50 file OGG + MP3 dự phòng dựng từ TimGM6mb, GPL-2, xem public/audio/drum-standard/ATTRIBUTION.txt).
 * Dùng được như nhạc cụ của Transport: midi = số General MIDI của tiếng trống.
 */
import { GM_DRUM, type DrumKey, type Instrument } from "@hocnhac/music-engine";

export type KitStyle = "basic" | "ballad" | "rock" | "latin";
export const KIT_STYLES: { key: KitStyle; label: string }[] = [
  { key: "basic", label: "Basic & Pop" },
  { key: "ballad", label: "Ballad" },
  { key: "rock", label: "Rock" },
  { key: "latin", label: "Latin" },
];
const NAMES: DrumKey[] = ["kick", "kick2", "sidestick", "snare", "handclap", "snare2", "tomlowfloor", "hh", "tomhighfloor", "hhpedal", "floor", "hhopen", "tomlow", "tom2", "crash", "tom1", "ride", "china", "ridebell", "tambourine", "splash", "cowbell", "crash2", "vibraslap", "ride2"];
const PAN: Partial<Record<DrumKey, number>> = { hh: -0.35, hhopen: -0.35, hhpedal: -0.35, crash: -0.28, crash2: 0.28, ride: 0.32, ride2: 0.32, tom1: -0.14, tom2: 0.14, floor: 0.28, tomlowfloor: 0.45 };
// Màu tiếng theo phong cách (như bản cũ): [lowshelf dB, peaking dB], độ cao, độ lớn.
const EQ: Record<KitStyle, [number, number]> = { basic: [0, 0], ballad: [2, -2], rock: [5, 3], latin: [-2, 3] };
const TUNE: Record<KitStyle, number> = { basic: 1, ballad: 0.965, rock: 1.045, latin: 1.025 };
const LEVEL: Record<KitStyle, number> = { basic: 1, ballad: 0.82, rock: 1.12, latin: 0.92 };

export class DrumSampler implements Instrument {
  private buffers = new Map<string, AudioBuffer>();
  private loading: Promise<number> | null = null;
  private active = new Set<AudioBufferSourceNode>();
  private openHat: GainNode | null = null;
  private round = 0;
  readonly bus: GainNode;
  private low: BiquadFilterNode;
  private peak: BiquadFilterNode;
  style: KitStyle = "basic";
  /** Báo cho phần hình khi một tiếng được hẹn (để mặt trống sáng đúng lúc vang). */
  onScheduled?: (name: DrumKey, when: number) => void;

  constructor(private ctx: AudioContext, private base = "/audio/drum-standard/", destination: AudioNode = ctx.destination) {
    this.bus = ctx.createGain();
    this.low = ctx.createBiquadFilter();
    this.low.type = "lowshelf";
    this.low.frequency.value = 180;
    this.peak = ctx.createBiquadFilter();
    this.peak.type = "peaking";
    this.peak.frequency.value = 2100;
    this.peak.Q.value = 0.7;
    this.bus.connect(this.low);
    this.low.connect(this.peak);
    this.peak.connect(destination);
  }

  load(): Promise<number> {
    if (this.loading) return this.loading;
    this.loading = Promise.all(
      NAMES.flatMap((name) => (["soft", "hard"] as const).map(async (level) => {
        // OGG trước (không trễ đầu file); Safari/iPad cũ không giải mã được OGG thì dùng MP3.
        for (const ext of ["ogg", "mp3"]) {
          try {
            const r = await fetch(`${this.base}${name}-${level}.${ext}`);
            if (!r.ok) continue;
            this.buffers.set(`${name}-${level}`, await this.ctx.decodeAudioData(await r.arrayBuffer()));
            return;
          } catch {
            /* thử định dạng kế tiếp; thiếu hẳn thì tiếng đó im, các tiếng khác vẫn chạy */
          }
        }
      })),
    ).then(() => this.buffers.size);
    return this.loading;
  }

  setStyle(style: KitStyle) {
    this.style = style;
    const [lo, hi] = EQ[style];
    this.low.gain.setTargetAtTime(lo, this.ctx.currentTime, 0.025);
    this.peak.gain.setTargetAtTime(hi, this.ctx.currentTime, 0.025);
  }
  setVolume(v: number) {
    this.bus.gain.setTargetAtTime(Math.max(0, v), this.ctx.currentTime, 0.02);
  }

  /** Gõ một tiếng (velocity MIDI 1…127) ngay hoặc tại `when`. */
  play(name: DrumKey, velocity = 96, when?: number) {
    const ctx = this.ctx;
    const level = velocity <= 84 ? "soft" : "hard";
    const buf = this.buffers.get(`${name}-${level}`) ?? this.buffers.get(`${name}-hard`) ?? this.buffers.get(`${name}-soft`);
    if (!buf) {
      void this.load();
      return false;
    }
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    const cym = /^(crash|ride|china|splash)/.test(name);
    src.buffer = buf;
    // Lệch rất nhẹ mỗi lần gõ cho đỡ máy móc.
    src.playbackRate.value = (0.987 + (this.round++ % 5) * 0.006) * TUNE[this.style];
    gain.gain.value = Math.max(0.12, Math.min(1.12, velocity / 110)) * (cym ? 0.77 : 1) * LEVEL[this.style];
    src.connect(gain);
    let out: AudioNode = gain;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = PAN[name] ?? 0;
      gain.connect(p);
      out = p;
    }
    out.connect(this.bus);
    const start = Math.max(ctx.currentTime, when ?? ctx.currentTime);
    // Hi-hat đóng chặn tiếng hi-hat mở đang vang.
    if ((name === "hh" || name === "hhpedal") && this.openHat) this.openHat.gain.setTargetAtTime(0.0001, start, 0.012);
    if (name === "hhopen") this.openHat = gain;
    src.start(start);
    this.active.add(src);
    src.onended = () => {
      this.active.delete(src);
      try {
        src.disconnect();
        out.disconnect();
      } catch {
        /* đã ngắt */
      }
    };
    return true;
  }

  noteAt(midi: number, when: number, _duration: number, velocity = 0.8) {
    const name = GM_DRUM[midi];
    if (!name) return;
    this.play(name, Math.round(velocity * 120), when);
    this.onScheduled?.(name, when);
  }

  stopAll() {
    for (const s of this.active) {
      try {
        s.stop();
      } catch {
        /* đã dừng */
      }
    }
    this.active.clear();
  }
}
