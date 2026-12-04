import { describe, expect, it } from "vitest";
import { demoLane, INTRO_MS, matchSungPitch, MicStabilizer, SolfegeGame, solfegeLanes, solfegeName, solfegeNameOctave, solfegePitch } from "../src/solfege";
import { ATTR_44, bar, n, parse, score } from "./helpers";

const sine = (hz: number, sr = 48000, len = 8192, amp = 0.3) => Float32Array.from({ length: len }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / sr));

describe("tên nốt", () => {
  it("Đô, Sol♯, quãng tám", () => {
    expect(solfegeName(60)).toBe("Đô");
    expect(solfegeName(68)).toBe("Sol♯");
    expect(solfegeNameOctave(67)).toBe("Sol4");
    expect(solfegeName(null)).toBe("Nghỉ");
  });
});

describe("dò cao độ giọng hát", () => {
  it("sóng sin 110–880 Hz: sai dưới 10 cent (bản cũ lệch thấp gần nửa cung do đọc giá trị chưa tính)", () => {
    for (const hz of [110, 196, 261.63, 440, 659.25, 880]) {
      const m = solfegePitch(sine(hz), 48000)!;
      expect(m).not.toBeNull();
      expect(Math.abs(m - (69 + 12 * Math.log2(hz / 440)))).toBeLessThan(0.1);
    }
  });
  it("im lặng hoặc quá nhỏ thì không trả cao độ; độ nhạy cao nhận tiếng nhỏ hơn", () => {
    expect(solfegePitch(new Float32Array(8192), 48000)).toBeNull();
    expect(solfegePitch(sine(440, 48000, 8192, 0.005), 48000, 0)).toBeNull();
    expect(solfegePitch(sine(440, 48000, 8192, 0.005), 48000, 1)).not.toBeNull();
  });
  it("so linh hoạt quãng tám; chế độ bắt buộc đúng quãng tám", () => {
    expect(matchSungPitch(48.3, 60).ok).toBe(true);
    expect(matchSungPitch(48.3, 60).octaveShift).toBe(12);
    expect(matchSungPitch(61, 60).ok).toBe(false);
    expect(matchSungPitch(60.8, 60).ok).toBe(true);
    expect(matchSungPitch(48, 60, true).ok).toBe(false);
    expect(matchSungPitch(60.2, null).ok).toBe(false);
  });
  it("lọc micro: cần 2 lần ổn định, bỏ khi lệch nhau", () => {
    const m = new MicStabilizer();
    expect(m.pushValue(60)).toBeNull();
    expect(m.pushValue(60.3)).toBeCloseTo(60.3);
    expect(m.pushValue(null)).toBeCloseTo(60.3);
    expect(m.pushValue(64)).toBeNull();
    const s = new MicStabilizer();
    expect(s.push(sine(440), 48000)).toBeNull();
    expect(s.push(sine(440), 48000)).toBeCloseTo(69, 0);
  });
});

describe("làn luyện từ MusicXML", () => {
  it("bỏ nốt phụ hợp âm, gộp nốt nối dây, giữ dấu lặng, bỏ làn chỉ có dấu lặng", () => {
    const tie = '<tie type="start"/>', tieStop = '<tie type="stop"/>';
    const s = parse(score([bar(n("C") + n("E", { chord: true }) + n("D", { extra: tie }) + n("D", { extra: tieStop }) + n("x", { rest: true }), { attrs: ATTR_44 })]));
    const lanes = solfegeLanes(s);
    expect(lanes).toHaveLength(1);
    expect(lanes[0].label).toBe("Part 1");
    expect(lanes[0].notes.map((x) => [x.t, x.d, x.midi])).toEqual([[0, 1, 60], [1, 2, 62], [3, 1, null]]);
  });
  it("bè piano hai khuông thành hai làn tay phải / tay trái", () => {
    const attrs = "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>";
    const s = parse(score([bar(n("C", { dur: 4, type: "whole", staff: 1 }) + "<backup><duration>4</duration></backup>" + n("C", { dur: 4, type: "whole", octave: 3, staff: 2 }), { attrs })]));
    expect(solfegeLanes(s).map((l) => l.label)).toEqual(["Part 1 · tay phải", "Part 1 · tay trái"]);
  });
});

describe("lượt luyện", () => {
  const start = (g: SolfegeGame) => {
    g.toggle();
    g.update(0, 16);
    let t = 0;
    while (g.phase === "launch") g.update((t += 80), 80);
    return t;
  };
  it("đọc tự do: khởi động rồi chờ hát; 2 lần nghe đúng thì nhận nốt, nhảy sang nốt sau", () => {
    const g = new SolfegeGame();
    g.load(demoLane().notes);
    let t = start(g);
    expect(g.phase).toBe("done");
    expect(t).toBeGreaterThanOrEqual(INTRO_MS);
    expect(g.currentIndexAt()).toBe(0);
    g.hear(61.5, t); // sai
    expect(g.hits.size).toBe(0);
    g.hear(48.2, t); // đúng (thấp một quãng tám)
    expect(g.hits.size).toBe(0);
    g.hear(60.1, t);
    expect(g.hits.has(0)).toBe(true);
    expect(g.hitJump).not.toBeNull();
    // Hết 820 ms nhảy, rồi bay sang nốt 1.
    g.update((t += 450), 16);
    expect(g.sounds.some((s) => s.kind === "correct")).toBe(true);
    g.update((t += 450), 16);
    expect(g.flight).toMatchObject({ from: 0, to: 1 });
    g.update((t += 2000), 16);
    expect(g.flight).toBeNull();
    expect(g.currentIndexAt()).toBe(1);
  });
  it("đọc tự do: dấu lặng tự bước qua sau 250 ms", () => {
    const g = new SolfegeGame();
    g.load([
      { noteId: 0, t: 0, d: 1, midi: null, rest: true, measure: "1" },
      { noteId: 1, t: 1, d: 1, midi: 60, rest: false, measure: "1" },
    ]);
    let t = start(g);
    g.update((t += 100), 16);
    g.update((t += 300), 16);
    expect(g.flight).toMatchObject({ from: 0, to: 1 });
    g.update((t += 2000), 16);
    expect(g.currentIndexAt()).toBe(1);
    expect(g.hits.has(0)).toBe(false);
  });
  it("phím ảo: bấm sai báo lỗi, bấm đúng nhận nốt; chuyển giọng tính vào nốt cần bấm", () => {
    const g = new SolfegeGame();
    g.load(demoLane().notes);
    g.transpose = 2;
    expect(g.press(60, "piano", 0)).toBe(false);
    expect(g.sounds.at(-1)).toEqual({ kind: "wrong" });
    expect(g.press(62, "piano", 0)).toBe(true);
    expect(g.hits.has(0)).toBe(true);
  });
  it("đọc theo tiết tấu: đếm vào 2 ô, lỡ nốt thì ngã và đọc lại từ đầu ô trước", () => {
    const g = new SolfegeGame();
    g.readingMode = "rhythm";
    g.bpm = 60;
    g.load(Array.from({ length: 12 }, (_, i) => ({ noteId: i, t: i, d: 1, midi: 60 + (i % 5), rest: false, measure: String(1 + Math.floor(i / 4)) })), 4);
    let t = start(g);
    expect(g.phase).toBe("count");
    expect(g.q).toBeGreaterThan(-8.01);
    expect(g.q).toBeLessThan(-7.8);
    // Chạy hết 8 phách đếm vào + nốt 0..5 không hát (1 phách = 1 giây).
    for (let i = 0; i < 8 * 50 + 50; i++) g.update((t += 20), 20);
    expect(g.phase).toBe("done");
    // Rời nốt 0 chưa hát: ngã, quay về ô đầu.
    expect(g.bad.has(0)).toBe(true);
    expect(g.q).toBe(0);
    expect(g.fallUntil).toBeGreaterThan(t - 100);
  });
  it("đọc theo tiết tấu, báo sai và đi tiếp; chấm đúng thời điểm", () => {
    const g = new SolfegeGame();
    g.readingMode = "rhythm";
    g.wrongPolicy = "continue";
    g.load([0, 1, 2, 3].map((i) => ({ noteId: i, t: i, d: 1, midi: 60, rest: false, measure: "1" })), 4);
    let t = start(g);
    while (g.q < 0.05) g.update((t += 20), 20);
    g.hear(60, t);
    g.hear(60, t);
    expect(g.grade).toEqual({ pitch: 1, timing: 1 });
    for (let i = 0; i < 400; i++) g.update((t += 20), 20);
    expect(g.finished).toBe(true);
    expect(g.bad.size).toBeGreaterThan(0);
    expect(g.message).toContain("Hoàn thành");
  });
  it("đọc theo tiết tấu ở tempo nhanh: hát đúng từng nốt thì không bị bắt đọc lại", () => {
    const g = new SolfegeGame();
    g.readingMode = "rhythm";
    g.bpm = 160;
    g.load(Array.from({ length: 16 }, (_, i) => ({ noteId: i, t: i * 0.5, d: 0.5, midi: 60 + (i % 7), rest: false, measure: String(1 + Math.floor(i / 8)) })), 4);
    let t = start(g);
    let guard = 0;
    while (!g.finished && guard++ < 5000) {
      g.update((t += 16), 16);
      const i = g.currentIndexAt();
      if (g.phase === "done" && g.q >= 0 && !g.hits.has(i)) g.press(g.expected(i)!, "piano", t);
    }
    expect(g.finished).toBe(true);
    expect(g.bad.size).toBe(0);
    expect(g.hits.size).toBe(16);
    expect(g.grade.pitch).toBe(16);
    expect(g.grade.timing).toBe(16);
  });
});
