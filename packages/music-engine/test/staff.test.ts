import { describe, expect, it } from "vitest";
import { buildTimeline } from "../src/timeline";
import { buildStaffModel, keySignaturePositions, midiToStep, staffPosition, typeFromTicks } from "../src/staff";
import { ATTR_44, bar, n, parse, repeatBack, score } from "./helpers";

const G = { sign: "G", line: 2, octaveChange: 0 };
const F = { sign: "F", line: 4, octaveChange: 0 };

describe("vị trí nốt trên khuông", () => {
  it("khóa Sol: Mi4 dòng 1, Đô4 dòng kẻ phụ dưới, Fa5 dòng 5", () => {
    expect(staffPosition("E", 4, G)).toBe(0);
    expect(staffPosition("C", 4, G)).toBe(-2);
    expect(staffPosition("B", 4, G)).toBe(4);
    expect(staffPosition("F", 5, G)).toBe(8);
    expect(staffPosition("G", 3, { ...G, octaveChange: -1 })).toBe(2);
  });
  it("khóa Fa: Sol2 dòng 1, Đô4 dòng kẻ phụ trên; khóa Đô dòng 3: Đô4 giữa khuông", () => {
    expect(staffPosition("G", 2, F)).toBe(0);
    expect(staffPosition("A", 3, F)).toBe(8);
    expect(staffPosition("C", 4, F)).toBe(10);
    expect(staffPosition("C", 4, { sign: "C", line: 3, octaveChange: 0 })).toBe(4);
  });
  it("hóa biểu: Rê trưởng (2 thăng) và Fa trưởng (1 giáng) ở khóa Sol và khóa Fa", () => {
    expect(keySignaturePositions(2, G)).toEqual([8, 5]);
    expect(keySignaturePositions(-1, G)).toEqual([4]);
    expect(keySignaturePositions(7, F)).toEqual([6, 3, 7, 4, 1, 5, 2]);
    expect(keySignaturePositions(0, G)).toEqual([]);
  });
  it("MIDI sang bậc, trường độ sang kiểu nốt", () => {
    expect(midiToStep(60)).toEqual({ step: "C", octave: 4 });
    expect(midiToStep(61)).toEqual({ step: "C", octave: 4 });
    expect(midiToStep(71)).toEqual({ step: "B", octave: 4 });
    expect(typeFromTicks(960)).toBe("quarter");
    expect(typeFromTicks(480 * 3)).toBe("quarter");
    expect(typeFromTicks(240)).toBe("16th");
  });
});

describe("đọc thông tin in của nốt", () => {
  it("đọc khóa, hóa biểu, kiểu nốt, chấm dôi, dấu hóa, đuôi, dấu nối đuôi", () => {
    const attrs = "<attributes><divisions>2</divisions><key><fifths>-2</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number=\"1\"><sign>G</sign><line>2</line></clef><clef number=\"2\"><sign>F</sign><line>4</line></clef></attributes>";
    const xml = score([bar(
      n("F", { dur: 3, extra: "<dot/><accidental>sharp</accidental><stem>down</stem>", staff: 1 }) +
      n("G", { dur: 1, type: "eighth", extra: "<stem>up</stem><beam number=\"1\">begin</beam>", staff: 1 }) +
      n("C", { dur: 4, type: "half", octave: 3, staff: 2 }) +
      "<note><rest><display-step>B</display-step><display-octave>4</display-octave></rest><duration>4</duration><type>half</type><staff>1</staff></note>",
      { attrs })]);
    const s = parse(xml.replace("<duration>1</duration><type>eighth", "<duration>1</duration><type>eighth"));
    const [a, b, c, r] = s.notes;
    expect(a).toMatchObject({ step: "F", octave: 4, noteType: "quarter", dots: 1, accidental: "sharp", stem: "down", keyFifths: -2, clef: { sign: "G", line: 2 } });
    expect(b).toMatchObject({ noteType: "eighth", stem: "up", beam: "begin" });
    expect(c).toMatchObject({ staff: 1, step: "C", octave: 3, clef: { sign: "F", line: 4 } });
    expect(r).toMatchObject({ rest: true, step: "B", octave: 4 });
  });
  it("đổi khóa giữa bài áp dụng cho các nốt sau", () => {
    const s = parse(score([
      bar(n("C"), { attrs: ATTR_44 }),
      bar(n("C"), { number: "2", attrs: "<attributes><clef><sign>F</sign><line>4</line></clef></attributes>" }),
    ]));
    expect(s.notes[0].clef.sign).toBe("G");
    expect(s.notes[1].clef.sign).toBe("F");
  });
});

describe("mô hình khuông cho Timeline", () => {
  it("mỗi khuông một dải, nốt theo từng lần lặp, giữ nốt nối dây và dấu lặng", () => {
    const tie = '<tie type="start"/><notations><tied type="start"/></notations>';
    const tieStop = '<tie type="stop"/><notations><tied type="stop"/></notations>';
    const s = parse(score([
      bar(n("C") + n("D") + n("E", { extra: tie }) + n("E", { extra: tieStop }), { attrs: ATTR_44 }),
      bar(n("G", { dur: 2, type: "half" }) + n("x", { rest: true, dur: 2, type: "half" }), { number: "2", right: repeatBack() }),
    ], 2));
    const tl = buildTimeline(s);
    const m = buildStaffModel(s, tl);
    expect(m.tracks.map((t) => t.label)).toEqual(["Part 1", "Part 2"]);
    // 2 bè × (4 + 2 nốt) × 2 lần (dấu nhắc lại)
    expect(m.events).toHaveLength(24);
    const p1 = m.events.filter((e) => e.track === 0);
    expect(p1.map((e) => e.playTick / 960)).toEqual([0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 14]);
    expect(p1[3]).toMatchObject({ tieStop: true, pos: 0 });
    expect(p1[5]).toMatchObject({ rest: true, pos: 4, type: "half" });
    expect(p1[0].pos).toBe(-2);
    expect(new Set(p1.map((e) => e.occurrenceId)).size).toBe(4);
  });
  it("bè piano hai khuông ghi tay phải, tay trái", () => {
    const attrs = "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>";
    const s = parse(score([bar(n("C", { dur: 4, type: "whole", staff: 1 }) + "<backup><duration>4</duration></backup>" + n("C", { dur: 4, type: "whole", octave: 3, staff: 2 }), { attrs })]));
    const m = buildStaffModel(s, buildTimeline(s));
    expect(m.tracks.map((t) => t.label)).toEqual(["Part 1 · tay phải", "Part 1 · tay trái"]);
    expect(m.events.map((e) => [e.track, e.pos])).toEqual([[0, -2], [1, 3]]);
  });
});
