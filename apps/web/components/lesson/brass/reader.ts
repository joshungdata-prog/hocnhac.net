/**
 * Đọc nhạc: phát tên nốt bằng bộ giọng xướng âm tổng hợp tiếng Việt (public/audio/solfege-voice, xem README.txt).
 * Mỗi bộ mẫu là một file WAV ghép nhiều âm tiết; manifest.json ghi vị trí, đoạn lặp nguyên âm và cao độ gốc.
 */
import { octavePlan, voiceArticulation, voiceDescriptor, voiceGender, type ReadNote, type VoiceSpeed } from "@hocnhac/music-engine";

interface Segment {
  offset: number;
  loopStart: number;
  loopEnd: number;
  anchor: number;
  vowelAt: number;
}
interface Manifest {
  version: number;
  banks: Record<string, { file: string; duration: number; entries: Record<string, Record<VoiceSpeed, Segment>> }>;
}

export class VoiceReader {
  private meta: Manifest | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private shifts = new Map<string, number>();
  private sources = new Set<AudioBufferSourceNode>();

  constructor(private ctx: AudioContext, private destination: (part: number) => AudioNode, private base = "/audio/solfege-voice/") {}

  private async manifest(): Promise<Manifest> {
    if (this.meta) return this.meta;
    const r = await fetch(`${this.base}manifest.json`);
    if (!r.ok) throw new Error("Không tải được danh mục giọng đọc.");
    const m = (await r.json()) as Manifest;
    if (!m.banks) throw new Error("Bộ giọng đọc chưa đầy đủ.");
    this.meta = m;
    return m;
  }

  private shiftKey = (n: ReadNote) => `${n.part}:${voiceGender(n)}`;
  private describe(n: ReadNote) {
    return voiceDescriptor(n, this.shifts.get(this.shiftKey(n)) ?? 0);
  }

  /** Chọn quãng tám cho từng bè rồi tải các bộ mẫu cần dùng (tối đa 3 tải cùng lúc). */
  async prepare(notes: ReadNote[]) {
    const groups = new Map<string, ReadNote[]>();
    for (const n of notes) {
      const k = this.shiftKey(n);
      const g = groups.get(k);
      if (g) g.push(n);
      else groups.set(k, [n]);
    }
    for (const [k, g] of groups) this.shifts.set(k, octavePlan(g, voiceGender(g[0])));
    const keys = [...new Set(notes.map((n) => this.describe(n).key))].filter((k) => !this.buffers.has(k));
    if (!keys.length) return;
    const meta = await this.manifest();
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(3, keys.length) }, async () => {
      while (next < keys.length) {
        const key = keys[next++];
        const bank = meta.banks[key];
        if (!bank) throw new Error(`Thiếu bộ mẫu giọng ${key}.`);
        const r = await fetch(`${this.base}${bank.file}`);
        if (!r.ok) throw new Error(`Không tải được bộ giọng ${key}.`);
        const buf = await this.ctx.decodeAudioData(await r.arrayBuffer());
        if (buf.duration + 0.025 < bank.duration) throw new Error(`File giọng đọc chưa đầy đủ: ${key}.`);
        this.buffers.set(key, buf);
      }
    }));
  }

  /** Hát một nốt tại `when` trong `duration` giây. `voices` = số bè đang đọc (để cân âm lượng). */
  play(n: ReadNote, when: number, duration: number, voices = 1, gain = 0.65) {
    const meta = this.meta;
    if (!meta) return;
    const d = this.describe(n);
    const buf = this.buffers.get(d.key);
    const entries = meta.banks[d.key]?.entries[d.word];
    if (!buf || !entries) return;
    const rate = 2 ** ((d.target - d.anchor) / 12);
    const seg = entries[voiceArticulation(entries, duration, rate)];
    if (!seg) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    // Giữ nguyên âm bằng cách lặp đoạn nguyên âm cho tới hết nốt.
    src.loop = true;
    src.loopStart = seg.loopStart;
    src.loopEnd = seg.loopEnd;
    const start = Math.max(ctx.currentTime, when);
    const span = Math.max(0.02, duration);
    const end = start + span;
    const attack = Math.min(0.004, span * 0.12);
    const release = Math.min(0.012, span * 0.18);
    const level = (0.34 * Math.max(0.2, gain)) / Math.sqrt(Math.max(1, voices));
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(level, start + attack);
    g.gain.setValueAtTime(level, end - release);
    g.gain.linearRampToValueAtTime(0, end);
    src.connect(g);
    g.connect(this.destination(n.part));
    src.start(start, seg.offset);
    src.stop(end + 0.003);
    this.sources.add(src);
    src.onended = () => {
      this.sources.delete(src);
      try {
        src.disconnect();
        g.disconnect();
      } catch {
        /* đã ngắt */
      }
    };
  }

  stopAll() {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* đã dừng */
      }
    }
    this.sources.clear();
  }
}
