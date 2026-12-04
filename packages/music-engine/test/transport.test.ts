import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { beatTicks, buildTimeline, countInPlan, CountVoice, PPQ, Transport, type Instrument } from "../src/index";
import { bar, fourQuarters, parse, repeatBack, simple, tempo } from "./helpers";

class FakeCtx {
  currentTime = 0;
  destination = {};
  sampleRate = 8000;
  said: { when: number; dur: number }[] = [];
  createOscillator() {
    return { type: "", frequency: { value: 0, setValueAtTime() {} }, connect() {}, start() {}, stop() {} };
  }
  createGain() {
    return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} };
  }
  createBuffer(_c: number, len: number) {
    return { getChannelData: () => new Float32Array(len) };
  }
  createBufferSource() {
    const self = this;
    const node = { buffer: null as { duration: number } | null, playbackRate: { value: 1 }, connect() {}, start(when: number) {
      if (node.buffer && node.buffer.duration > 0.1) self.said.push({ when, dur: node.buffer.duration / node.playbackRate.value });
    }, stop() {} };
    return node;
  }
  decodeAudioData(_ab: ArrayBuffer, ok: (b: unknown) => void) {
    ok({ duration: 0.3 });
  }
}

function setup(xml: string, opts: { rate?: number } = {}) {
  const score = parse(xml);
  const tl = buildTimeline(score, { fixedBpm: 60 });
  const ctx = new FakeCtx();
  const played: { midi: number; when: number; dur: number }[] = [];
  const inst: Instrument = { noteAt: (midi, when, dur) => played.push({ midi, when, dur }), stopAll: vi.fn() };
  const media = { currentTime: 0, playbackRate: 1, volume: 1, muted: false, paused: true, play: vi.fn(), pause: vi.fn() };
  const t = new Transport(ctx as unknown as BaseAudioContext, tl, { instrument: inst, beats: beatTicks(score, tl), rate: opts.rate, tracks: [{ media, lead: 2 }] });
  const advance = (sec: number) => {
    const steps = Math.round(sec / 0.025);
    for (let i = 0; i < steps; i++) {
      ctx.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
  };
  return { t, ctx, played, advance, media, tl, inst };
}

const scale = simple([
  (a) => bar(tempo(120) + "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>" +
    "<note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>" +
    "<note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>" +
    "<note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>", { attrs: a }),
  () => bar(fourQuarters("G"), { number: "2" }),
]);

describe("transport", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("tempo cố định của bài học thay cho tempo ghi trong bản nhạc", () => {
    const { tl } = setup(scale);
    expect(tl.tempo).toEqual([{ playTick: 0, bpm: 60, seconds: 0 }]);
  });

  it("hẹn nốt đúng giây theo đồng hồ âm thanh", () => {
    const { t, played, advance } = setup(scale);
    t.play();
    advance(4.5);
    const start = played[0].when;
    expect(played.slice(0, 5).map((p) => +(p.when - start).toFixed(6))).toEqual([0, 1, 2, 3, 4]);
    expect(played[0].dur).toBeCloseTo(1, 6);
    expect(t.currentTick()).toBeGreaterThan(4 * PPQ);
  });

  it("dừng rồi phát tiếp giữ đúng vị trí", () => {
    const { t, advance } = setup(scale);
    t.play();
    advance(2.06);
    t.pause();
    const at = t.currentTick();
    expect(Math.abs(at - 2 * PPQ)).toBeLessThan(20);
    advance(5);
    expect(t.currentTick()).toBe(at);
    t.play();
    advance(1);
    expect(t.currentTick()).toBeGreaterThan(at + 0.8 * PPQ);
  });

  it("đổi tempo giữa chừng không nhảy vị trí", () => {
    const { t, advance, played } = setup(scale);
    t.play();
    advance(2.06);
    const before = t.currentTick();
    t.setRate(0.5);
    expect(Math.abs(t.currentTick() - before)).toBeLessThan(PPQ * 0.1);
    const n0 = played.length;
    advance(4);
    const later = played.slice(n0);
    expect(later.length).toBeGreaterThan(0);
    // ở tempo một nửa, các nốt đen cách nhau 2 giây
    if (later.length >= 2) expect(later[1].when - later[0].when).toBeCloseTo(2, 6);
  });

  it("vòng A-B quay lại điểm A", () => {
    const { t, advance, played } = setup(scale);
    t.setLoop({ start: 4 * PPQ, end: 6 * PPQ });
    t.play(4 * PPQ);
    advance(5);
    const midis = played.map((p) => p.midi);
    expect(midis.slice(0, 6)).toEqual([67, 67, 67, 67, 67, 67]);
    const tick = t.currentTick();
    expect(tick).toBeGreaterThanOrEqual(4 * PPQ);
    expect(tick).toBeLessThan(6 * PPQ);
  });

  it("beat/vocal bắt đầu đúng vị trí file và theo tempo", () => {
    const { t, media, advance } = setup(scale, { rate: 0.75 });
    t.play(2 * PPQ);
    advance(0.1);
    expect(media.currentTime).toBeCloseTo(2 + 2, 6); // 2 giây nhạc + lead 2 giây
    expect(media.playbackRate).toBe(0.75);
    expect(media.play).toHaveBeenCalled();
  });

  it("đếm vào 2 ô trước khi phát, con trỏ đứng yên trong lúc đếm", () => {
    const { t, played, advance } = setup(scale);
    t.setCountIn({ beats: 4, beatType: 4, unitTicks: PPQ });
    t.play();
    advance(4);
    expect(t.currentTick()).toBe(0);
    expect(played.length).toBe(0);
    advance(4.2);
    expect(played.length).toBeGreaterThan(0);
    expect(t.currentTick()).toBeGreaterThan(0);
  });

  it("phát hết bài thì dừng và báo kết thúc", () => {
    const score = parse(simple([(a) => bar(fourQuarters(), { attrs: a, right: repeatBack() })]));
    const tl = buildTimeline(score, { fixedBpm: 120 });
    const ctx = new FakeCtx();
    const onEnded = vi.fn();
    const t = new Transport(ctx as unknown as BaseAudioContext, tl, { onEnded });
    t.play();
    for (let i = 0; i < 200; i++) {
      ctx.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
    expect(onEnded).toHaveBeenCalledOnce();
    expect(t.state).toBe("stopped");
  });

  it("đếm vào: 2 ô, có giọng đọc số và \"and\", nhạc vào ngay sau phần đếm", async () => {
    const { t, ctx, played, advance } = setup(scale);
    const voice = new CountVoice(ctx as unknown as BaseAudioContext, "/v/", (async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) })) as unknown as typeof fetch);
    await voice.load();
    t.setCountIn({ beats: 4, beatType: 4, unitTicks: PPQ, voice });
    t.play();
    advance(9);
    // 60 bpm: ô 1 đọc 4 số, ô 2 đọc 4 số + 4 "and" = 12 lần nói trong 8 giây đầu.
    expect(ctx.said.length).toBe(12);
    const start = ctx.said[0].when;
    expect(played[0].when - start).toBeCloseTo(8, 6);
  });
});

describe("kế hoạch đếm vào", () => {
  it("nhịp đơn: ô 1 đếm số, ô 2 chèn and", () => {
    const p = countInPlan(3, 4, 0.5);
    expect(p.hits.map((h) => h.number ?? "and")).toEqual([1, 2, 3, 1, "and", 2, "and", 3, "and"]);
    expect(p.hits.at(-1)!.offset).toBe(5.5);
  });
  it("6/8 nhanh: ô 1 đếm hai phách lớn, ô 2 đếm 1…6", () => {
    expect(countInPlan(6, 8, 0.2).hits.map((h) => h.number)).toEqual([1, 2, 1, 2, 3, 4, 5, 6]);
    expect(countInPlan(6, 8, 0.4).hits.length).toBe(12);
  });
});

describe("giọng đếm một tốc độ", () => {
  const durs: Record<string, number> = { "": 0.35, "-fast": 0.27, "-veryfast": 0.22, "-ultrafast": 0.16 };
  const ctx = { decodeAudioData: (ab: ArrayBuffer, ok: (b: unknown) => void) => ok({ duration: ab.byteLength / 1000 }) };
  const fetcher = (async (url: string) => {
    const suf = Object.keys(durs).filter((s) => s && url.endsWith(`${s}.wav`))[0] ?? "";
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(Math.round(durs[suf] * 1000)) };
  }) as unknown as typeof fetch;

  it("chọn cùng một bản cho mọi chữ, chậm nhất mà vẫn vừa", async () => {
    const v = new CountVoice(ctx as unknown as BaseAudioContext, "/v/", fetcher);
    await v.load();
    await new Promise((r) => setTimeout(r, 0));
    expect(v.chooseVariant([{ word: "one", slot: 0.5 }, { word: "and", slot: 0.4 }])).toEqual({ suffix: "", rate: 1 });
    expect(v.chooseVariant([{ word: "one", slot: 0.5 }, { word: "and", slot: 0.23 }])).toEqual({ suffix: "-veryfast", rate: 1 });
    const fast = v.chooseVariant([{ word: "and", slot: 0.1 }])!;
    expect(fast.suffix).toBe("-ultrafast");
    expect(fast.rate).toBeCloseTo(1.12);
  });
});
