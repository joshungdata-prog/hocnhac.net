import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildTimeline, extractMxl, isZip, PPQ, secondsToTick, stepIndexAt, tickToSeconds } from "../src/index";
import { ATTR_44, bar, ending, fourQuarters, n, parse, repeatBack, repeatFwd, score, simple, tempo, words } from "./helpers";

const order = (xml: string) => buildTimeline(parse(xml)).occurrences.map((o) => o.measure);

describe("đọc MusicXML", () => {
  it("tính tick, cao độ và giây ở tempo 60", () => {
    const s = parse(score([bar(tempo(60) + n("C") + n("D") + n("E") + n("F"), { attrs: ATTR_44 })]));
    expect(s.title).toBe("Test");
    expect(s.notes.map((x) => x.midi)).toEqual([60, 62, 64, 65]);
    expect(s.notes.map((x) => x.tick)).toEqual([0, 960, 1920, 2880]);
    const tl = buildTimeline(s);
    expect(tl.notes.map((x) => tickToSeconds(tl, x.playTick))).toEqual([0, 1, 2, 3]);
    expect(tl.durationTicks).toBe(4 * PPQ);
  });

  it("ô đầu thiếu phách (pickup) chỉ dài bằng nội dung", () => {
    const s = parse(score([
      bar(n("G"), { number: "0", implicit: true, attrs: ATTR_44 }),
      bar(fourQuarters(), { number: "1" }),
    ]));
    expect(s.measures[0].durationTicks).toBe(PPQ);
    expect(s.measures[1].startTick).toBe(PPQ);
    expect(s.measures[0].number).toBe("0");
  });

  it("liên ba móc đơn ra đúng tick", () => {
    const attrs = "<attributes><divisions>3</divisions><time><beats>1</beats><beat-type>4</beat-type></time></attributes>";
    const t = "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>";
    const s = parse(score([bar(n("C", { dur: 1, type: "eighth", extra: t }) + n("D", { dur: 1, type: "eighth", extra: t }) + n("E", { dur: 1, type: "eighth", extra: t }), { attrs })]));
    expect(s.notes.map((x) => x.tick)).toEqual([0, 320, 640]);
  });

  it("hợp âm và nhiều voice (backup) cùng thời điểm; viên bi chọn nốt cao nhất", () => {
    const xml = score([bar(
      n("C", { dur: 4, type: "whole", voice: 1 }) + n("E", { dur: 4, type: "whole", voice: 1, chord: true }) +
      "<backup><duration>4</duration></backup>" +
      n("G", { dur: 2, type: "half", voice: 2, octave: 4 }) + n("A", { dur: 2, type: "half", voice: 2, octave: 4 }),
      { attrs: ATTR_44 },
    )]);
    const tl = buildTimeline(parse(xml));
    expect(tl.steps.map((s) => s.playTick)).toEqual([0, 2 * PPQ]);
    const s = parse(xml);
    const midiOf = (id: number | null) => s.notes.find((x) => x.id === id)?.midi;
    expect(midiOf(tl.steps[0].melodyNoteId)).toBe(67); // G4 cao hơn E4
    expect(midiOf(tl.steps[1].melodyNoteId)).toBe(69); // A4
  });

  it("nốt nối qua vạch nhịp vang một lần nhưng con trỏ vẫn dừng ở nốt nối", () => {
    const xml = simple([
      (a) => bar(n("C") + n("C") + n("C") + n("C", { extra: '<tie type="start"/><notations><tied type="start"/></notations>' }), { attrs: a }),
      () => bar(n("C", { extra: '<tie type="stop"/><notations><tied type="stop"/></notations>' }) + n("D") + n("E") + n("F"), { number: "2" }),
    ]);
    const tl = buildTimeline(parse(xml));
    const tied = tl.notes.find((x) => x.playTick === 3 * PPQ)!;
    expect(tied.durationTicks).toBe(2 * PPQ);
    expect(tl.notes.find((x) => x.playTick === 4 * PPQ)).toBeUndefined();
    expect(tl.steps.some((s) => s.playTick === 4 * PPQ)).toBe(true);
    // Nốt nối không phát âm: viên bi đứng yên trên nốt đầu, không nhảy sang nốt nối.
    const step = tl.steps.find((st) => st.playTick === 4 * PPQ)!;
    expect(step.melodyNoteId).toBe(tied.noteId);
    expect(step.laneNoteIds[0]).toBe(tied.noteId);
    expect(tl.steps.find((st) => st.playTick === 3 * PPQ)!.melodyNoteId).toBe(tied.noteId);
  });

  it("dấu lặng: viên bi không có nốt", () => {
    const tl = buildTimeline(parse(simple([(a) => bar(n("C") + n("C", { rest: true }) + n("D") + n("E"), { attrs: a })])));
    expect(tl.steps[1].melodyNoteId).toBeNull();
  });

  it("nốt hoa mỹ vang ngay trước nốt chính, không tạo bước con trỏ", () => {
    const grace = '<note><grace/><pitch><step>D</step><octave>4</octave></pitch><voice>1</voice><type>eighth</type></note>';
    const tl = buildTimeline(parse(simple([(a) => bar(n("C") + grace + n("C") + n("C") + n("C"), { attrs: a })])));
    expect(tl.steps).toHaveLength(4);
    const g = tl.notes.find((x) => x.grace)!;
    expect(g.playTick).toBe(PPQ - PPQ / 16);
  });

  it("đọc được file nén .mxl", () => {
    const xml = simple([(a) => bar(fourQuarters(), { attrs: a })]);
    const zip = zipSync({
      "META-INF/container.xml": strToU8('<container><rootfiles><rootfile full-path="score.xml"/></rootfiles></container>'),
      "score.xml": strToU8(xml),
    });
    expect(isZip(zip)).toBe(true);
    expect(parse(extractMxl(zip)).notes).toHaveLength(4);
  });

  it("đọc được file mẫu của module kèn bản cũ", () => {
    const file = fileURLToPath(new URL("../../../legacy/v10.14f/lesson-modules/brass/demo.musicxml", import.meta.url));
    const s = parse(readFileSync(file, "utf8"));
    expect(s.parts.length).toBeGreaterThan(0);
    expect(s.notes.length).toBeGreaterThan(0);
    const tl = buildTimeline(s);
    expect(tl.steps.length).toBeGreaterThan(0);
    expect(tl.durationTicks).toBeGreaterThan(0);
  });
});

describe("trải thứ tự phát", () => {
  const m = (i: number, o: Parameters<typeof bar>[1] = {}) => (a: string) => bar(fourQuarters(), { number: String(i + 1), attrs: a, ...o });

  it("không có dấu lặp", () => {
    expect(order(simple([m(0), m(1), m(2)]))).toEqual([0, 1, 2]);
  });

  it("repeat đơn và mã lần lặp", () => {
    const xml = simple([m(0, { left: repeatFwd }), m(1, { right: repeatBack() }), m(2)]);
    const tl = buildTimeline(parse(xml));
    expect(tl.occurrences.map((o) => o.measure)).toEqual([0, 1, 0, 1, 2]);
    expect(tl.occurrences.map((o) => o.occurrenceId)).toEqual(["m0#1", "m1#1", "m0#2", "m1#2", "m2#1"]);
    expect(tl.occurrences[2].playTick).toBe(8 * PPQ);
  });

  it("repeat không có dấu mở quay về đầu bài", () => {
    expect(order(simple([m(0), m(1, { right: repeatBack() }), m(2)]))).toEqual([0, 1, 0, 1, 2]);
  });

  it("repeat 3 lần", () => {
    expect(order(simple([m(0, { left: repeatFwd, right: repeatBack(3) }), m(1)]))).toEqual([0, 0, 0, 1]);
  });

  it("hai đoạn repeat liên tiếp", () => {
    expect(order(simple([m(0, { right: repeatBack() }), m(1, { left: repeatFwd }), m(2, { right: repeatBack() })]))).toEqual([0, 0, 1, 2, 1, 2]);
  });

  it("volta 1 / 2", () => {
    const xml = simple([
      m(0, { left: repeatFwd }), m(1),
      m(2, { left: ending("1", "start"), right: ending("1", "stop") + repeatBack() }),
      m(3, { left: ending("2", "start"), right: ending("2", "discontinue") }),
      m(4),
    ]);
    expect(order(xml)).toEqual([0, 1, 2, 0, 1, 3, 4]);
  });

  it("volta nhiều ô và volta 1,2 / 3", () => {
    const xml = simple([
      m(0, { left: repeatFwd }),
      m(1, { left: ending("1, 2", "start") }),
      m(2, { right: ending("1, 2", "stop") + repeatBack(3) }),
      m(3, { left: ending("3", "start"), right: ending("3", "stop") }),
      m(4),
    ]);
    expect(order(xml)).toEqual([0, 1, 2, 0, 1, 2, 0, 3, 4]);
  });

  it("D.C. al Fine", () => {
    const xml = simple([
      m(0), m(1, { attrs: words("Fine", '<sound fine="yes"/>') }), m(2), m(3, { attrs: words("D.C. al Fine", '<sound dacapo="yes"/>') }),
    ]);
    expect(order(xml)).toEqual([0, 1, 2, 3, 0, 1]);
  });

  it("D.S. al Coda", () => {
    const segno = '<direction><direction-type><segno/></direction-type><sound segno="segno"/></direction>';
    const coda = '<direction><direction-type><coda/></direction-type><sound coda="coda"/></direction>';
    const xml = simple([
      m(0), m(1, { attrs: segno }), m(2, { attrs: words("To Coda", '<sound tocoda="coda"/>') }),
      m(3, { attrs: words("D.S. al Coda", '<sound dalsegno="segno"/>') }), m(4, { attrs: coda }),
    ]);
    expect(order(xml)).toEqual([0, 1, 2, 3, 1, 2, 4]);
  });

  it("sau D.C. vẫn chơi lại dấu lặp và volta như bản V10.14F", () => {
    const xml = simple([
      m(0, { left: repeatFwd }),
      m(1, { left: ending("1", "start"), right: ending("1", "stop") + repeatBack() }),
      m(2, { left: ending("2", "start"), right: ending("2", "discontinue") }),
      m(3, { attrs: words("D.C.", '<sound dacapo="yes"/>') }),
    ]);
    expect(order(xml)).toEqual([0, 1, 0, 2, 3, 0, 1, 0, 2, 3]);
  });

  it("Coda đặt trước To Coda (đoạn intro) và ô cuối có cả D.S. al Coda lẫn al Fine", () => {
    const segno = '<direction><direction-type><segno/></direction-type><sound segno="segno"/></direction>';
    const coda = '<direction><direction-type><coda/></direction-type><sound coda="coda"/></direction>';
    // Giống bài "Anh hùng Việt Nam": Coda ở ô 1, Segno ở ô 2, ô 3 có To Coda + Fine, ô 4 có hai D.S.
    const xml = simple([
      m(0), m(1, { attrs: coda }), m(2, { attrs: segno }),
      m(3, { attrs: words("To") + words("Fine", '<sound tocoda="coda"/><sound fine="yes"/>') }),
      m(4, { attrs: words("D.S. al Coda", '<sound dalsegno="segno"/>') + words("D.S. al Fine", '<sound dalsegno="segno"/>') }),
    ]);
    // Lượt 1: 0-4, D.S. về 2, To Coda về 1 (intro), đọc tiếp tới 4, D.S. lần hai về 2, dừng ở Fine (3).
    expect(order(xml)).toEqual([0, 1, 2, 3, 4, 2, 3, 1, 2, 3, 4, 2, 3]);
  });

  it("chỉ nhảy D.C. một lần (không lặp vô hạn)", () => {
    const xml = simple([m(0), m(1, { attrs: words("D.C.", '<sound dacapo="yes"/>') })]);
    expect(order(xml)).toEqual([0, 1, 0, 1]);
  });
});

describe("tempo và đồng hồ", () => {
  it("đổi tempo giữa bài", () => {
    const xml = simple([
      (a) => bar(tempo(60) + fourQuarters(), { attrs: a }),
      () => bar(tempo(120) + fourQuarters(), { number: "2" }),
    ]);
    const tl = buildTimeline(parse(xml));
    expect(tickToSeconds(tl, 4 * PPQ)).toBe(4);
    expect(tickToSeconds(tl, 8 * PPQ)).toBe(6);
    expect(secondsToTick(tl, 5)).toBe(6 * PPQ);
  });

  it("sau D.C. dùng lại tempo đầu bài", () => {
    const xml = simple([
      (a) => bar(tempo(60) + fourQuarters(), { attrs: a }),
      () => bar(tempo(120) + fourQuarters() , { number: "2" }) .replace("</measure>", words("D.C.", '<sound dacapo="yes"/>') + "</measure>"),
    ]);
    const tl = buildTimeline(parse(xml));
    expect(tl.occurrences.map((o) => o.measure)).toEqual([0, 1, 0, 1]);
    // ô 1 (60) 4s, ô 2 (120) 2s, ô 1 lần hai lại 60.
    expect(tickToSeconds(tl, 12 * PPQ)).toBe(10);
  });

  it("hệ số tempo của người học và phép đổi ngược", () => {
    const tl = buildTimeline(parse(simple([(a) => bar(tempo(90) + fourQuarters(), { attrs: a })])));
    expect(tickToSeconds(tl, 3 * PPQ, 0.5)).toBeCloseTo(4, 10);
    expect(secondsToTick(tl, tickToSeconds(tl, 1234, 1.25), 1.25)).toBeCloseTo(1234, 6);
  });

  it("metronome với nốt đen chấm khi không có sound tempo", () => {
    const met = '<direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>40</per-minute></metronome></direction-type></direction>';
    const s = parse(simple([(a) => bar(met + fourQuarters(), { attrs: a })]));
    expect(s.tempos[0].bpm).toBe(60);
  });

  it("tìm bước con trỏ theo tick", () => {
    const tl = buildTimeline(parse(simple([(a) => bar(fourQuarters(), { attrs: a })])));
    expect(stepIndexAt(tl, -1)).toBe(-1);
    expect(stepIndexAt(tl, 0)).toBe(0);
    expect(stepIndexAt(tl, 1500)).toBe(1);
    expect(stepIndexAt(tl, 99999)).toBe(3);
  });
});
