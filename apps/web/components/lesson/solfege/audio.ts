/** Âm thanh của Xướng âm: nốt mẫu, tiếng đúng/sai, đệm hợp âm, metronome và trống (tổng hợp, không cần file). */

export type ToneType = "sine" | "triangle" | "square";

export class SolfegeAudio {
  ctx: AudioContext | null = null;
  volume = 0.8;
  private voices: OscillatorNode[] = [];
  private lastWrong = -9999;

  get context(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    }
    return this.ctx;
  }
  async resume() {
    try {
      await this.context.resume();
    } catch {
      /* trình duyệt chặn khi chưa có thao tác: thử lại ở lần bấm sau */
    }
  }

  /** Một nốt có đường bao ngắn (oscillator() của bản cũ). */
  tone(midi: number, at: number, dur: number, vol = 0.06, type: ToneType | OscillatorType = "triangle") {
    if (!Number.isFinite(midi)) return;
    const a = this.context, o = a.createOscillator(), g = a.createGain();
    const v = Math.max(0.0002, vol * this.volume);
    o.type = type;
    o.frequency.setValueAtTime(440 * 2 ** ((midi - 69) / 12), at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(v, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.09, dur));
    o.connect(g);
    g.connect(a.destination);
    o.start(at);
    o.stop(at + Math.max(0.1, dur) + 0.02);
    this.voices.push(o);
    if (this.voices.length > 120) this.voices.splice(0, 60);
  }

  private blip(freq: number, at: number, dur: number, vol: number, type: OscillatorType) {
    const a = this.context;
    if (a.state !== "running") return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * this.volume), at + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  /** Ba nốt đi lên vui tai khi hát đúng. */
  correct() {
    const t = this.context.currentTime + 0.006;
    this.blip(659.25, t, 0.13, 0.055, "sine");
    this.blip(830.61, t + 0.075, 0.14, 0.05, "triangle");
    this.blip(1046.5, t + 0.16, 0.24, 0.04, "sine");
  }
  /** Hai tiếng trầm khi sai (không lặp quá dày). */
  wrong() {
    const now = performance.now();
    if (now - this.lastWrong < 750) return;
    this.lastWrong = now;
    const t = this.context.currentTime + 0.006;
    this.blip(220, t, 0.075, 0.037, "square");
    this.blip(165, t + 0.11, 0.085, 0.032, "square");
  }
  /** Đệm hợp âm trưởng ba nốt rải nhẹ dưới nốt đang hát (như bản cũ). */
  harmony(midi: number) {
    const t = this.context.currentTime + 0.01, base = midi - 12;
    [0, 4, 7].forEach((iv, i) => this.tone(base + iv, t + i * 0.05, 0.28, 0.022, "triangle"));
  }
  metronome(at: number, strong: boolean) {
    this.tone(strong ? 90 : 82, at, 0.05, strong ? 0.06 : 0.035, "square");
  }
  drum(at: number, strong: boolean) {
    this.tone(strong ? 48 : 40, at, 0.08, strong ? 0.09 : 0.04, "triangle");
  }

  close() {
    this.voices.forEach((o) => {
      try {
        o.stop();
      } catch {
        /* đã dừng */
      }
    });
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

/**
 * Lịch gõ phách theo đồng hồ AudioContext (đặt trước ~110 ms, không gõ theo từng khung hình).
 * Nhịp kép (6/8, 9/8, 12/8) gõ theo chấm dôi đen như bản cũ.
 */
export class BeatScheduler {
  private nextTime = 0;
  private nextBeat = -1;
  reset() {
    this.nextTime = 0;
    this.nextBeat = -1;
  }
  /** songQ: vị trí tính từ đầu phần đếm vào (phách đen). */
  run(audio: SolfegeAudio, songQ: number, bpm: number, beats: number, beatType: number, play: (at: number, strong: boolean) => void) {
    const a = audio.context, quarter = 60 / bpm;
    const compound = beatType === 8 && beats % 3 === 0 && beats > 3;
    const tickQ = compound ? 1.5 : 4 / (beatType || 4);
    const measureQ = Math.max(1, beats * (4 / (beatType || 4)));
    if (!this.nextTime || this.nextTime < a.currentTime - 0.2) {
      this.nextBeat = Math.max(0, Math.ceil((songQ - 0.03) / tickQ));
      this.nextTime = a.currentTime + Math.max(0, (this.nextBeat * tickQ - songQ) * quarter);
    }
    let n = 0;
    while (this.nextTime < a.currentTime + 0.11 && n++ < 6) {
      const per = Math.max(1, Math.round(measureQ / tickQ));
      play(this.nextTime, this.nextBeat % per === 0);
      this.nextBeat++;
      this.nextTime += quarter * tickQ;
    }
  }
}
