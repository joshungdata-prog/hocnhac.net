import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { beatTicks, buildTimeline, PPQ, Transport, type Instrument } from "../src/index";
import { bar, fourQuarters, parse, repeatBack, simple, tempo } from "./helpers";

class FakeCtx {
  currentTime = 0;
  destination = {};
  createOscillator() {
    return { frequency: { value: 0 }, connect() {}, start() {}, stop() {} };
  }
  createGain() {
    return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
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
    t.setCountIn({ beats: 8, unitTicks: PPQ, perBar: 4 });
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
});
