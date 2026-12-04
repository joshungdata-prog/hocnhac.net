import type { Timeline } from "../types";
import { secondsToTick, tickToSeconds, type Beat } from "../timeline";
import { click, type Instrument } from "./sampler";
import { CountVoice, countInPlan, woodClick, type SoundHandle } from "./count-voice";

/** Phần tối thiểu của HTMLMediaElement mà transport cần (beat / vocal mp3). */
export interface MediaTrack {
  currentTime: number;
  playbackRate: number;
  volume: number;
  muted: boolean;
  paused: boolean;
  play(): Promise<void> | void;
  pause(): void;
}

export interface TransportOptions {
  /** Hệ số tempo: 1 = như bài học, 0.5 = chậm một nửa. */
  rate?: number;
  /** Hẹn trước bao nhiêu giây (mặc định 0,12). */
  lookahead?: number;
  /** Chu kỳ bộ hẹn giờ (ms, mặc định 25). */
  intervalMs?: number;
  instrument?: Instrument | null;
  beats?: Beat[];
  metronome?: boolean;
  /**
   * Beat/vocal: `lead` = giây trong file tại đầu ô nhịp đầu tiên (audio_offsets của bản cũ).
   * Vị trí trong file = giây của bài ở tempo gốc + lead.
   */
  tracks?: { media: MediaTrack; lead: number }[];
  /** Hiệu chỉnh độ trễ thiết bị (giây), cộng vào vị trí file như hn-sync-ms của bản cũ. */
  deviceSync?: number;
  /** Bè/nốt bị tắt tiếng (theo PlayNote). */
  muted?: (note: Timeline["notes"][number]) => boolean;
  onEnded?: () => void;
  /** Nơi nhận tiếng metronome (để chỉnh âm lượng riêng); mặc định loa. */
  clickOutput?: AudioNode;
  /**
   * Đếm vào 2 ô nhịp trước khi phát, như bản cũ: ô 1 "one two three four", ô 2 "one and two and…".
   * `beats`/`beatType` = nhịp của bản nhạc, `unitTicks` = độ dài một phách viết.
   * `voice` = giọng đếm (thiếu thì chỉ có tiếng gõ).
   */
  countIn?: CountInOptions | null;
}

export interface CountInOptions {
  beats: number;
  beatType: number;
  unitTicks: number;
  voice?: CountVoice | null;
  /** Âm lượng tiếng đếm (0…1, mặc định 0,75 như bản cũ). */
  level?: number;
}

export type TransportState = "stopped" | "playing" | "paused";

interface Anchor {
  /** Giây AudioContext tại đó trục phát ở `tick`. */
  time: number;
  tick: number;
}

/**
 * Đồng hồ phát duy nhất. Mọi vị trí (con trỏ, viên bi, beat) đọc từ đây, tính theo
 * AudioContext.currentTime nên không trôi khi phát lâu. Âm thanh được hẹn trước một
 * khoảng ngắn bằng bộ hẹn giờ độc lập với khung hình.
 */
export class Transport {
  state: TransportState = "stopped";
  private rate: number;
  private anchors: Anchor[] = [];
  private scheduledTick = 0;
  private pausedTick = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private noteIndex = 0;
  private beatIndex = 0;
  private loop: { start: number; end: number } | null = null;
  private trackTimers: ReturnType<typeof setTimeout>[] = [];
  private countSounds: SoundHandle[] = [];

  constructor(private ctx: BaseAudioContext, private tl: Timeline, private opts: TransportOptions = {}) {
    this.rate = opts.rate ?? 1;
  }

  get durationTicks() {
    return this.tl.durationTicks;
  }

  getRate() {
    return this.rate;
  }

  /** Tick hiện tại trên trục phát (đọc mỗi khung hình). */
  currentTick(): number {
    if (this.state !== "playing") return this.pausedTick;
    const now = this.ctx.currentTime;
    let a = this.anchors[0];
    for (const x of this.anchors) if (x.time <= now) a = x;
    if (!a) return this.pausedTick;
    if (now < a.time) return a.tick;
    const t = secondsToTick(this.tl, tickToSeconds(this.tl, a.tick, this.rate) + (now - a.time), this.rate);
    return Math.min(t, this.loop ? this.loop.end : this.tl.durationTicks);
  }

  /** Thời điểm (giây AudioContext) một tick sẽ vang, theo neo hiện có. */
  private timeOf(tick: number, a: Anchor): number {
    return a.time + tickToSeconds(this.tl, tick, this.rate) - tickToSeconds(this.tl, a.tick, this.rate);
  }

  play(fromTick?: number) {
    if (this.state === "playing") this.halt();
    const start = Math.max(0, Math.min(fromTick ?? this.pausedTick, this.tl.durationTicks));
    const startTick = start >= this.tl.durationTicks ? 0 : start;
    const resume = (this.ctx as AudioContext).resume?.();
    void resume;
    let time = this.ctx.currentTime + 0.06;
    const ci = this.opts.countIn;
    if (ci && ci.beats > 0) {
      // Đếm vào theo tempo tại điểm bắt đầu; nhạc bắt đầu ngay sau 2 ô đếm.
      const unitSec = tickToSeconds(this.tl, startTick + ci.unitTicks, this.rate) - tickToSeconds(this.tl, startTick, this.rate);
      time += this.scheduleCountIn(ci, time, unitSec);
    }
    this.anchors = [{ time, tick: startTick }];
    this.scheduledTick = startTick;
    this.noteIndex = lowerBound(this.tl.notes, startTick, (n) => n.playTick);
    this.beatIndex = lowerBound(this.opts.beats ?? [], startTick, (b) => b.playTick);
    this.state = "playing";
    this.startTracks(startTick, time);
    this.pump();
    this.timer = setInterval(() => this.pump(), this.opts.intervalMs ?? 25);
  }

  pause() {
    if (this.state !== "playing") return;
    const tick = this.currentTick();
    this.halt();
    this.pausedTick = tick;
    this.state = "paused";
  }

  stop() {
    this.halt();
    this.pausedTick = this.loop?.start ?? 0;
    this.state = "stopped";
  }

  seek(tick: number) {
    const t = Math.max(0, Math.min(tick, this.tl.durationTicks));
    if (this.state === "playing") this.play(t);
    else this.pausedTick = t;
  }

  /** Đổi tempo giữa chừng, giữ nguyên vị trí nhạc. */
  setRate(rate: number) {
    const r = Math.max(0.1, Math.min(4, rate));
    if (r === this.rate) return;
    if (this.state === "playing") {
      const tick = this.currentTick();
      this.rate = r;
      this.play(tick);
    } else this.rate = r;
  }

  setLoop(loop: { start: number; end: number } | null) {
    this.loop = loop && loop.end > loop.start ? loop : null;
    if (this.state === "playing") this.play(this.currentTick());
  }

  setCountIn(countIn: TransportOptions["countIn"]) {
    this.opts.countIn = countIn;
  }

  setMetronome(on: boolean) {
    this.opts.metronome = on;
  }

  dispose() {
    this.halt();
    this.state = "stopped";
  }

  /** Hẹn tiếng gõ + giọng đếm; trả về độ dài phần đếm (giây). */
  private scheduleCountIn(ci: CountInOptions, start: number, unitSec: number): number {
    const plan = countInPlan(ci.beats, ci.beatType, unitSec);
    const total = plan.beats * 2 * unitSec;
    const deadline = start + total;
    const level = ci.level ?? 0.75;
    const voice = ci.voice?.ready ? ci.voice : null;
    // Khoảng của mỗi chữ: tới chữ kế tiếp (hoặc tới lúc nhạc vào), trừ một chút cho dứt khoát.
    const words = plan.hits.map((h, i) => {
      const at = start + h.offset * unitSec;
      const nextAt = i + 1 < plan.hits.length ? start + plan.hits[i + 1].offset * unitSec : deadline;
      return { at, h, word: h.subdivision ? "and" : h.number ? CountVoice.wordFor(h.number) : "", slot: nextAt - at - 0.015 };
    });
    // Một giọng cho cả 2 ô: chọn bản nói theo ô đếm thứ nhất (đếm số theo phách, nghe rõ nhất)
    // rồi dùng đúng bản đó cho ô thứ hai, kể cả "and".
    const firstBar = words.filter((w) => w.word && w.h.offset < plan.beats).map((w) => ({ word: w.word, slot: 0.86 * w.h.span * unitSec }));
    const variant = voice?.chooseVariant(firstBar) ?? null;
    for (const { at, h, word, slot } of words) {
      this.countSounds.push(woodClick(this.ctx, at, (h.accent ? 0.18 : 0.13) * level));
      if (!voice || !variant || !word) continue;
      const gain = level * (h.subdivision ? 0.9 : 1.05 * (h.accent ? 1.12 : 1));
      const r = voice.say(at, h.subdivision ? "and" : h.number!, variant, gain, slot);
      if (r) this.countSounds.push(r);
    }
    return total;
  }

  private halt() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const s of this.countSounds) s.stop();
    this.countSounds = [];
    this.opts.instrument?.stopAll();
    this.stopTracks();
  }

  private pump() {
    const a = this.anchors[this.anchors.length - 1];
    const horizon = this.ctx.currentTime + (this.opts.lookahead ?? 0.12);
    const limit = this.loop ? this.loop.end : this.tl.durationTicks;
    const toTick = Math.min(limit, secondsToTick(this.tl, tickToSeconds(this.tl, a.tick, this.rate) + (horizon - a.time), this.rate));

    this.scheduleRange(this.scheduledTick, toTick, a);
    this.scheduledTick = toTick;

    // Dọn neo cũ (giữ neo mới nhất đã có hiệu lực).
    const now = this.ctx.currentTime;
    while (this.anchors.length > 1 && this.anchors[1].time <= now) this.anchors.shift();

    if (toTick >= limit) {
      const endTime = this.timeOf(limit, a);
      if (this.loop) {
        // Vòng A-B: neo mới tại điểm A, bắt đầu đúng lúc điểm B vang xong.
        this.anchors.push({ time: endTime, tick: this.loop.start });
        this.scheduledTick = this.loop.start;
        this.noteIndex = lowerBound(this.tl.notes, this.loop.start, (n) => n.playTick);
        this.beatIndex = lowerBound(this.opts.beats ?? [], this.loop.start, (b) => b.playTick);
        this.startTracks(this.loop.start, endTime);
      } else if (now >= endTime) {
        this.halt();
        this.pausedTick = this.tl.durationTicks;
        this.state = "stopped";
        this.opts.onEnded?.();
      }
    }
  }

  private scheduleRange(from: number, to: number, a: Anchor) {
    const notes = this.tl.notes;
    const inst = this.opts.instrument;
    while (this.noteIndex < notes.length && notes[this.noteIndex].playTick < to) {
      const n = notes[this.noteIndex++];
      if (n.playTick < from - 1 || !inst || this.opts.muted?.(n)) continue;
      const when = this.timeOf(n.playTick, a);
      const end = this.timeOf(n.playTick + n.durationTicks, a);
      inst.noteAt(n.midi, when, Math.max(0.05, end - when), 0.8, n);
    }
    const beats = this.opts.beats ?? [];
    while (this.beatIndex < beats.length && beats[this.beatIndex].playTick < to) {
      const b = beats[this.beatIndex++];
      if (b.playTick < from - 1 || !this.opts.metronome) continue;
      click(this.ctx, this.timeOf(b.playTick, a), b.downbeat, this.opts.clickOutput);
    }
  }

  private startTracks(tick: number, when: number) {
    const tracks = this.opts.tracks ?? [];
    if (!tracks.length) return;
    this.stopTracks();
    const scoreSeconds = tickToSeconds(this.tl, tick, 1);
    const delayMs = Math.max(0, (when - this.ctx.currentTime) * 1000);
    for (const { media, lead } of tracks) {
      const pos = scoreSeconds + lead + (this.opts.deviceSync ?? 0);
      try {
        media.pause();
        media.playbackRate = this.rate;
        media.currentTime = Math.max(0, pos);
      } catch {
        /* file chưa sẵn sàng */
      }
      this.trackTimers.push(
        setTimeout(() => {
          if (this.state === "playing") void Promise.resolve(media.play()).catch(() => undefined);
        }, delayMs),
      );
    }
  }

  private stopTracks() {
    for (const t of this.trackTimers) clearTimeout(t);
    this.trackTimers = [];
    for (const { media } of this.opts.tracks ?? []) {
      try {
        media.pause();
      } catch {
        /* bỏ qua */
      }
    }
  }
}

function lowerBound<T>(arr: T[], value: number, key: (x: T) => number): number {
  let lo = 0, hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (key(arr[mid]) < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

