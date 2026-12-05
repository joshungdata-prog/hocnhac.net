/**
 * Tiếng kèn cho Học Kèn & Hòa tấu: mỗi bè một bộ tiếng FluidR3_GM (CC BY 3.0, xem public/audio/brass/ATTRIBUTION.txt)
 * và một đường âm lượng riêng cho mixer. Bè bộ gõ dùng bộ trống Standard của module Học trống.
 * Mẫu tải theo từng nốt khi cần; nốt ngoài tầm có sẵn thì lấy mẫu gần nhất và đổi tốc độ phát.
 * Độ dày (tốp kèn): mỗi bè có thể đặt số người thổi; mỗi "người" là một lớp tiếng riêng: lệch cao độ vài cent,
 * vào trễ và tấn công (attack) khác nhau, rung hơi (vibrato) nhẹ lệch nhịp nhau, xen kẽ mẫu nốt kề bên để không
 * bị "một tiếng nhân bản", đứng trải trái/phải (bè trầm giữ gần giữa). Cả tốp đi qua chuỗi hoà âm như bản phối
 * phòng thu: cắt bớt chói trên ~5–7 kHz, nhấn vùng thân kèn ~1 kHz, bão hoà nhẹ cho dày, nén dính rồi vào vang
 * phòng có độ trễ đầu và tắt dần ấm (tham khảo bản beat mẫu chủ web gửi: kèn ấm, rộng stereo ở dải giữa, trầm ở giữa).
 */
import type { BrassPreset, Instrument, PlayNote, ReadNote } from "@hocnhac/music-engine";
import { DrumSampler } from "../drum/sampler";
import type { VoiceReader } from "./reader";

/** Tầm nốt có file mẫu của từng bộ tiếng (khớp thư mục public/audio/brass/<preset>/<midi>.mp3). */
export const SAMPLE_RANGE: Record<Exclude<BrassPreset, "percussion">, [number, number]> = {
  trumpet: [50, 86], trombone: [36, 77], tuba: [24, 62], french_horn: [36, 79], alto_sax: [46, 83], tenor_sax: [40, 77], clarinet: [46, 94], flute: [58, 98],
};
const LEVEL: Partial<Record<BrassPreset, number>> = { tuba: 1.15, trombone: 1, french_horn: 1.05, flute: 0.85 };

/** Số giả ngẫu nhiên 0..1 cố định theo hạt giống (lớp tiếng lệch đều, không ồn ngẫu nhiên mỗi lần). */
function hash(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Xung vang phòng: phản xạ sớm thưa, rồi đuôi tiếng ồn stereo tắt dần và tối dần (mất cao tần theo thời gian). */
function roomImpulse(ctx: BaseAudioContext, seconds: number) {
  const sr = ctx.sampleRate;
  const len = Math.round(sr * seconds);
  const pre = Math.round(sr * 0.018);
  const b = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / (len - pre);
      const k = 0.55 - 0.45 * t; // càng về sau càng tối
      lp += k * ((hash(i * 1.7 + c * 9973) * 2 - 1) - lp);
      d[i] = lp * Math.exp(-4.2 * t) * 1.6;
    }
    for (let e = 0; e < 7; e++) {
      const at = pre + Math.round(sr * (0.006 + hash(e * 7 + c * 3) * 0.05));
      if (at < len) d[at] += (hash(e * 13 + c) > 0.5 ? 1 : -1) * (0.5 - e * 0.05);
    }
  }
  return b;
}

/** Bão hoà mềm (tanh) cho tốp kèn dày và tròn hơn. */
function softClip(amount: number) {
  const n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(amount * x) / Math.tanh(amount);
  }
  return curve;
}

/** Bè trầm: giữ gần giữa sân khấu, ít trải trái/phải. */
const LOW: ReadonlySet<BrassPreset> = new Set(["tuba", "trombone"]);

export class BrassSampler implements Instrument {
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private voices = new Set<{ src: AudioBufferSourceNode; gain: GainNode }>();
  private buses: GainNode[] = [];
  private drums: DrumSampler | null = null;
  private players: number[] = [];
  private room: GainNode;
  private sections: { input: GainNode; air: BiquadFilterNode }[] = [];
  readonly output: GainNode;
  /** Đọc nhạc: khi bật, bè kèn hát tên nốt thay cho tiếng kèn. */
  reading: { reader: VoiceReader; notes: Map<number, ReadNote>; voices: () => number } | null = null;
  /** Báo khi một nốt được hẹn vang (để phần hình sáng phím/van đúng lúc). */
  onScheduled?: (note: PlayNote, when: number) => void;

  constructor(private ctx: AudioContext, private presets: BrassPreset[], private base = "/audio/brass/") {
    this.output = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 2.5;
    comp.attack.value = 0.012;
    comp.release.value = 0.22;
    this.output.connect(comp);
    comp.connect(ctx.destination);
    // Vang phòng chung (gửi từ bè có nhiều người thổi): tạo xung vang ngắn bằng tiếng ồn tắt dần.
    this.room = ctx.createGain();
    this.room.gain.value = 0;
    const conv = ctx.createConvolver();
    conv.buffer = roomImpulse(ctx, 2.2);
    const roomTone = ctx.createBiquadFilter();
    roomTone.type = "highpass";
    roomTone.frequency.value = 220; // vang không làm đục phần trầm
    this.room.connect(roomTone);
    roomTone.connect(conv);
    conv.connect(comp);
    this.buses = presets.map(() => {
      const g = ctx.createGain();
      g.connect(this.output);
      return g;
    });
    // Chuỗi hoà âm cho bè có tốp: lớp tiếng -> (bão hoà, nhấn thân kèn, cắt chói) -> đường âm lượng của bè.
    this.sections = presets.map((preset, i) => {
      const input = ctx.createGain();
      const drive = ctx.createWaveShaper();
      drive.curve = softClip(1.6);
      drive.oversample = "2x";
      const body = ctx.createBiquadFilter();
      body.type = "peaking";
      body.frequency.value = LOW.has(preset) ? 500 : 1100;
      body.Q.value = 0.8;
      body.gain.value = 2.5;
      const air = ctx.createBiquadFilter();
      air.type = "lowpass";
      air.frequency.value = 7000;
      air.Q.value = 0.5;
      input.connect(drive);
      drive.connect(body);
      body.connect(air);
      air.connect(this.buses[i]);
      return { input, air };
    });
    const drumPart = presets.indexOf("percussion");
    if (drumPart >= 0) {
      this.drums = new DrumSampler(ctx, "/audio/drum-standard/", this.buses[drumPart]);
      void this.drums.load();
    }
  }

  /** Mẫu sẽ dùng cho một nốt: file gần nhất trong tầm có sẵn và tỉ lệ đổi tốc độ. */
  private anchor(preset: Exclude<BrassPreset, "percussion">, midi: number, shift = 0) {
    const [lo, hi] = SAMPLE_RANGE[preset];
    const file = Math.max(lo, Math.min(hi, Math.round(midi) + shift));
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
      // Tốp nhiều người: tải thêm mẫu nốt kề bên để xen kẽ giữa các lớp.
      if ((this.players[n.part] ?? 1) > 1) for (const d of [-1, 1]) keys.add(this.anchor(preset, n.midi, d).key);
    }
    return Promise.all([...keys].map((k) => this.load(k)));
  }

  /** Đường âm lượng của một bè (để giọng đọc đi qua cùng mixer). */
  busOf(part: number): AudioNode {
    return this.buses[part] ?? this.output;
  }

  /** Số người thổi cùng bè (1 = solo). Bè nào có tốp thì bật thêm vang phòng cho hoà. */
  setPlayers(part: number, n: number) {
    this.players[part] = Math.max(1, Math.min(12, Math.round(n) || 1));
    const most = Math.max(1, ...this.players.filter(Boolean));
    this.room.gain.setTargetAtTime(most > 1 ? Math.min(0.42, 0.16 + most * 0.025) : 0.06, this.ctx.currentTime, 0.05);
    // Tốp càng đông tiếng càng ấm (bớt chói trên).
    const k = this.players[part];
    this.sections[part]?.air.frequency.setTargetAtTime(k > 1 ? Math.max(4800, 7200 - k * 200) : 12000, this.ctx.currentTime, 0.05);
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
    const n = this.players[part] ?? 1;
    const base = Math.max(this.ctx.currentTime, when);
    const peak = Math.max(0.05, Math.min(1, velocity)) * (LEVEL[preset] ?? 1) * 0.9;
    if (n <= 1) {
      this.layer(buf, rate, base, duration, peak, part, 0, null);
      return;
    }
    // Nhiều người: tổng âm lượng tăng nhẹ (không cộng thẳng); mỗi lớp là một người thổi hơi khác nhau.
    const each = (peak * (1 + 0.12 * Math.log2(n))) / Math.sqrt(n);
    const width = LOW.has(preset) ? 0.35 : 0.9;
    for (let i = 0; i < n; i++) {
      const spread = (i / (n - 1)) * 2 - 1; // -1..1
      const r1 = hash(midi * 31 + i * 17 + Math.round(base * 1000)) - 0.5;
      const r2 = hash(i * 101 + midi * 7) - 0.5; // cố định theo người: tính cách riêng của mỗi người thổi
      // Xen kẽ mẫu nốt kề bên (đã đổi tốc độ về đúng cao độ) để âm sắc mỗi người khác nhau một chút.
      let b = buf, rr = rate;
      if (i % 3 !== 0) {
        const nb = this.anchor(preset, midi, i % 3 === 1 ? 1 : -1);
        const alt = this.buffers.get(nb.key);
        if (alt) { b = alt; rr = nb.rate; } else void this.load(nb.key);
      }
      const cents = spread * 7 + r1 * 6 + r2 * 4;
      const delay = i === 0 ? 0 : 0.006 + Math.abs(r1) * 0.03 + Math.abs(r2) * 0.012;
      this.layer(b, rr * 2 ** (cents / 1200), base + delay, duration, each * (0.9 + r1 * 0.2), part, spread * width, {
        attack: 0.014 + Math.abs(r2) * 0.05,
        vibRate: 4.6 + r2 * 1.6,
        vibDepth: 5 + Math.abs(r1) * 8,
      });
    }
  }

  /** Một lớp tiếng (một người thổi). */
  private layer(buf: AudioBuffer, rate: number, start: number, duration: number, peak: number, part: number, pan: number,
    crowd: { attack: number; vibRate: number; vibDepth: number } | null) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const end = start + Math.max(0.08, duration * 0.96);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + (crowd?.attack ?? 0.012));
    // Rung hơi nhẹ, vào sau đầu nốt một chút như người thổi thật (chỉ khi nốt đủ dài).
    let lfo: OscillatorNode | null = null;
    if (crowd && duration > 0.35) {
      lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = crowd.vibRate;
      depth.gain.setValueAtTime(0, start);
      depth.gain.linearRampToValueAtTime(crowd.vibDepth, start + Math.min(0.5, duration * 0.6));
      lfo.connect(depth);
      depth.connect(src.detune);
      lfo.start(start);
      lfo.stop(end + 0.12);
    }
    gain.gain.setValueAtTime(peak, end);
    gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.09);
    src.connect(gain);
    let out: AudioNode = gain;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      gain.connect(p);
      out = p;
    }
    if (crowd) {
      out.connect(this.sections[part]?.input ?? this.buses[part] ?? this.output);
      out.connect(this.room);
    } else {
      out.connect(this.buses[part] ?? this.output);
      out.connect(this.room);
    }
    src.start(start);
    src.stop(end + 0.12);
    const v = { src, gain };
    this.voices.add(v);
    src.onended = () => {
      this.voices.delete(v);
      try {
        gain.disconnect();
        if (out !== gain) out.disconnect();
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
