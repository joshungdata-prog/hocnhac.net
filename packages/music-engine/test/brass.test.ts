import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTimeline } from "../src/timeline";
import { parse } from "./helpers";
import { BrassGate, WOODWIND_KEYS, brassFingering, brassParts, brassPitch, brassSteps, demoBrassXml, slideFraction } from "../src/brass";

const sine = (hz: number, sr = 44100, n = 8192) => Float32Array.from({ length: n }, (_, i) => 0.3 * Math.sin((2 * Math.PI * hz * i) / sr) + 0.08 * Math.sin((4 * Math.PI * hz * i) / sr));

describe("Học kèn", () => {
  const score = parse(demoBrassXml());
  const tl = buildTimeline(score);

  it("đọc chuyển giọng: trumpet B♭ phát thấp hơn nốt viết một cung", () => {
    expect(score.parts[0].transpose).toBe(-2);
    const first = score.notes.find((n) => n.part === 0 && n.midi !== null)!;
    expect(first.midi).toBe(72); // C5 viết
    const played = tl.notes.find((n) => n.noteId === first.id)!;
    expect(played.midi).toBe(70); // B♭4 âm thực
    expect(tl.durationTicks).toBe(4 * 4 * 960);
  });

  it("nhận loại kèn và thế bấm như bản cũ", () => {
    const [tpt, tbn] = brassParts(score);
    expect(tpt.preset).toBe("trumpet");
    expect(tpt.profile.id).toBe("trumpet_bb");
    expect(tbn.preset).toBe("trombone");
    expect(tbn.profile.id).toBe("trombone");
    // Trumpet tra theo nốt viết: C5 = 0 van, D5 = van 1, E5 = 0, D4 = 1-3, C♯4 = 1-2-3.
    expect(brassFingering(tpt, 72).value).toBe("0");
    expect(brassFingering(tpt, 74).value).toBe("1");
    expect(brassFingering(tpt, 76).value).toBe("0");
    expect(brassFingering(tpt, 62).value).toBe("13");
    expect(brassFingering(tpt, 61).value).toBe("123");
    // Trombone tra theo âm thực: B♭2 = vị trí 1, E♭3 = vị trí 3.
    expect(brassFingering(tbn, 46).value).toBe("1");
    expect(brassFingering(tbn, 51).value).toBe("3");
    // Bảng riêng của giáo viên thắng bảng mặc định.
    const [custom] = brassParts(score, { P1: { fingerings: { "72": "13" }, instrument: "baritone_tc" } });
    expect(custom.profile.id).toBe("baritone_tc");
    expect(brassFingering(custom, 72).value).toBe("13");
    expect(slideFraction("1")).toBe(0);
    expect(slideFraction("7")).toBeCloseTo(1, 5);
  });

  it("bảng phím kèn gỗ khớp bản cũ", () => {
    const src = readFileSync(new URL("../../../legacy/v10.14f/lesson-modules/brass/woodwind-keys.js", import.meta.url), "utf8");
    const legacy = JSON.parse(src.slice(src.indexOf("{"), src.lastIndexOf("}") + 1)) as Record<string, Record<string, string>>;
    for (const [k, map] of Object.entries(legacy)) expect(Object.fromEntries(Object.entries(WOODWIND_KEYS[k]).map(([m, v]) => [String(m), v]))).toEqual(map);
  });

  it("các bước luyện theo âm thực của bè", () => {
    const steps = brassSteps(score, tl, 0);
    expect(steps.length).toBe(14);
    expect(steps[0]).toMatchObject({ playTick: 0, midi: 70, written: 72 });
    expect(brassSteps(score, tl, 1).map((s) => s.midi)).toEqual([46, 53, 51, 53, 46]);
  });

  it("dò cao độ và cửa ±10 cent cần giữ hơi", () => {
    const hz = brassPitch(sine(466.16), 44100)!.hz;
    expect(Math.abs(1200 * Math.log2(hz / 466.16))).toBeLessThan(5);
    expect(brassPitch(new Float32Array(8192), 44100)).toBeNull();
    const g = new BrassGate();
    g.setTarget(70, true);
    expect(g.sample(466.16, 0).pass).toBe(false);
    expect(g.sample(466.16, 0.1).pass).toBe(false);
    expect(g.sample(466.16, 0.2).pass).toBe(true);
    // Lệch 30 cent: không qua.
    g.setTarget(72);
    const off = 523.25 * 2 ** (30 / 1200);
    g.sample(off, 1);
    g.sample(off, 1.1);
    expect(g.sample(off, 1.2).inTune).toBe(false);
    // Nốt kế trùng nốt vừa qua: phải nhả hơi trước.
    g.setTarget(70);
    g.setTarget(70);
    expect(g.sample(466.16, 2).awaitRelease).toBe(true);
    g.sample(null, 2.1);
    g.sample(null, 2.2);
    g.sample(466.16, 2.3);
    expect(g.sample(466.16, 2.6).pass).toBe(true);
  });
});
