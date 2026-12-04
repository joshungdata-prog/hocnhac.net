import { describe, expect, it } from "vitest";
import { buildScoreLayout, buildTimeline, playheadAt, PPQ, type DrawnNote } from "../src/index";
import { bar, fourQuarters, parse, simple } from "./helpers";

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
