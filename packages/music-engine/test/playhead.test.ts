import { describe, expect, it } from "vitest";
import { buildScoreLayout, buildTimeline, playheadAt, PPQ, type DrawnNote } from "../src/index";
import { bar, fourQuarters, n, parse, score, simple } from "./helpers";

describe("viên bi nảy sang nốt kế tiếp", () => {
  const score = parse(simple([(a) => bar(fourQuarters("C"), { attrs: a })]));
  const tl = buildTimeline(score, { fixedBpm: 60 });
  const drawn: DrawnNote[] = score.notes.map((n, i) => ({ measure: 0, staff: 0, relTick: n.tick, x: 100 + i * 50, y: 80, rest: false }));
  const layout = buildScoreLayout(score, tl, drawn, [{ measure: 0, x: 90, width: 220, top: 60, bottom: 120 }]);

  it("đứng yên trên nốt, rồi bay vòng cung và chạm nốt sau đúng lúc nó vang", () => {
    const sit = playheadAt(score, tl, layout, PPQ * 0.2, undefined, { hop: true }).ball!;
    expect([sit.x, sit.y, sit.hop]).toEqual([100, 80, 0]);
    const mid = playheadAt(score, tl, layout, PPQ * 0.775, undefined, { hop: true }).ball!;
    expect(mid.x).toBeGreaterThan(110);
    expect(mid.x).toBeLessThan(140);
    expect(mid.y).toBeLessThan(80);
    const land = playheadAt(score, tl, layout, PPQ, undefined, { hop: true }).ball!;
    expect([land.x, land.y, land.hop]).toEqual([150, 80, 0]);
  });

  it("tắt nảy thì viên bi chỉ đổi chỗ khi nốt mới vang", () => {
    const b = playheadAt(score, tl, layout, PPQ * 0.9).ball!;
    expect([b.x, b.y]).toEqual([100, 80]);
  });
});

describe("mỗi bè / khuông một viên bi", () => {
  const ATTR = "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>";
  // Tay phải: 4 nốt đen (bè 1) + một nốt tròn bè 2; tay trái: 2 nốt trắng (bè 5).
  const xml = score([bar(
    n("E", { staff: 1, voice: 1, octave: 5 }) + n("F", { staff: 1, voice: 1, octave: 5 }) + n("G", { staff: 1, voice: 1, octave: 5 }) + n("A", { staff: 1, voice: 1, octave: 5 }) +
    "<backup><duration>4</duration></backup>" + n("C", { staff: 1, voice: 2, type: "whole", dur: 4 }) +
    "<backup><duration>4</duration></backup>" + n("C", { staff: 2, voice: 5, octave: 3, type: "half", dur: 2 }) + n("G", { staff: 2, voice: 5, octave: 2, type: "half", dur: 2 }),
    { attrs: ATTR },
  )]);
  const sc = parse(xml);
  const tl = buildTimeline(sc, { fixedBpm: 60 });
  const drawn: DrawnNote[] = sc.notes.map((nt) => ({ measure: 0, staff: nt.staff, relTick: nt.tick, x: 100 + nt.tick / 10, y: nt.staff === 0 ? 50 + (80 - (nt.midi ?? 0)) : 200, rest: false }));
  const layout = buildScoreLayout(sc, tl, drawn, [{ measure: 0, x: 90, width: 600, top: 40, bottom: 240 }]);

  it("tách làn theo khuông và bè", () => {
    expect(tl.lanes.map((l) => `${l.staff}:${l.voice}`)).toEqual(["0:1", "0:2", "1:5"]);
  });

  it("mỗi viên bi theo nốt của làn mình, không nhảy sang làn khác", () => {
    const at = (tick: number) => playheadAt(sc, tl, layout, tick).balls.map((b) => b && sc.notes.find((x) => x.id === b.noteId)!.midi);
    expect(at(0)).toEqual([76, 60, 48]);
    expect(at(PPQ)).toEqual([77, 60, 48]);
    expect(at(2 * PPQ)).toEqual([79, 60, 43]);
    expect(at(3 * PPQ)).toEqual([81, 60, 43]);
  });
});
