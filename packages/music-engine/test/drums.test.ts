import { describe, expect, it } from "vitest";
import { buildTimeline } from "../src/timeline";
import { classifyDrum, demoDrumXml, drumHits, drumTimeline, judgeDrumHit, PAD_OF } from "../src/drums";
import { PPQ } from "../src/types";
import { bar, parse, repeatBack } from "./helpers";

const u = (step: string, oct: number, opts: { inst?: string; head?: string; chord?: boolean; dur?: number; tie?: string } = {}) =>
  `<note>${opts.chord ? "<chord/>" : ""}<unpitched><display-step>${step}</display-step><display-octave>${oct}</display-octave></unpitched><duration>${opts.dur ?? 1}</duration>${opts.tie ? `<tie type="${opts.tie}"/>` : ""}${opts.inst ? `<instrument id="${opts.inst}"/>` : ""}<voice>1</voice><type>quarter</type>${opts.head ? `<notehead>${opts.head}</notehead>` : ""}</note>`;
const ATTR = "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>percussion</sign></clef></attributes>";
const drumScore = (measures: string[], instruments = "") =>
  `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Drums</part-name>${instruments}</score-part></part-list><part id="P1">${measures.join("")}</part></score-partwise>`;

describe("bản trống", () => {
  it("nhận tiếng trống theo tên nhạc cụ, rồi theo số MIDI", () => {
    expect(classifyDrum("Acoustic Bass Drum", 35)).toBe("kick");
    expect(classifyDrum("Bass Drum 2", 35)).toBe("kick2");
    expect(classifyDrum("Closed Hi-Hat", 43)).toBe("hh"); // số MIDI lệch 1 của một số phần mềm: tên quyết định
    expect(classifyDrum("Open Hi-Hat", 0)).toBe("hhopen");
    expect(classifyDrum("Ride Bell", 0)).toBe("ridebell");
    expect(classifyDrum("Crash Cymbal 2", 0)).toBe("crash2");
    expect(classifyDrum("High Floor Tom", 0)).toBe("tomhighfloor");
    expect(classifyDrum("", 38)).toBe("snare");
    expect(classifyDrum("Kazoo", null)).toBeNull();
  });
  it("bài mẫu: 4 ô, 56 tiếng gõ đúng thứ tự và đúng tiếng", () => {
    const sc = parse(demoDrumXml());
    const tl = buildTimeline(sc);
    const hits = drumHits(sc, tl);
    expect(hits).toHaveLength(56);
    expect(hits[0].inst === "crash" || hits[0].inst === "kick").toBe(true);
    const at = (tick: number) => hits.filter((h) => h.playTick === tick).map((h) => h.inst).sort();
    expect(at(0)).toEqual(["crash", "kick"]);
    expect(at(PPQ)).toEqual(["hh", "snare"]);
    expect(at(PPQ / 2)).toEqual(["hh"]);
    expect(hits.filter((h) => h.inst === "kick")).toHaveLength(16);
    expect(hits.filter((h) => h.inst === "snare")).toHaveLength(8);
    expect(sc.tempos[0].bpm).toBe(90);
  });
  it("không khai báo nhạc cụ: đoán theo vị trí in; nốt nối dây không gõ lại", () => {
    const sc = parse(drumScore([bar(u("F", 4) + u("C", 5) + u("G", 5, { head: "x" }) + u("C", 5, { tie: "start" }), { attrs: ATTR }), bar(u("C", 5, { tie: "stop" }) + u("E", 5) + u("A", 4) + u("D", 5), { number: "2" })]));
    const hits = drumHits(sc, buildTimeline(sc));
    expect(hits.map((h) => h.inst)).toEqual(["kick", "snare", "hh", "snare", "tom1", "floor", "tom2"]);
  });
  it("trải dấu lặp: tiếng gõ lặp lại đúng vị trí phát", () => {
    const inst = `<score-instrument id="I1"><instrument-name>Snare</instrument-name></score-instrument>`;
    const sc = parse(drumScore([bar(u("C", 5, { inst: "I1" }) + u("C", 5, { inst: "I1" }) + u("C", 5, { inst: "I1" }) + u("C", 5, { inst: "I1" }), { attrs: ATTR, right: repeatBack() })], inst));
    const tl = buildTimeline(sc);
    const hits = drumHits(sc, tl);
    expect(hits).toHaveLength(8);
    expect(hits[4].playTick).toBe(4 * PPQ);
    const dtl = drumTimeline(tl, hits);
    expect(dtl.notes.map((n) => n.midi)).toEqual(Array(8).fill(38));
  });
  it("luyện tập: đúng tiếng trong ±0,16 giây thì tính, sai tiếng hay lệch nhịp thì không", () => {
    const sc = parse(demoDrumXml());
    const tl = buildTimeline(sc);
    const hits = drumHits(sc, tl);
    const done = new Set<number>();
    const tickPerSec = (90 / 60) * PPQ;
    // Snare ở phách 2 (tick PPQ): đánh sớm 0,1 giây vẫn đúng.
    const i = judgeDrumHit(tl, hits, done, "snare", PPQ - 0.1 * tickPerSec, 1);
    expect(hits[i].inst).toBe("snare");
    expect(hits[i].playTick).toBe(PPQ);
    done.add(i);
    // Đánh lại cùng chỗ: nốt đã tính rồi, không còn nốt snare gần đó.
    expect(judgeDrumHit(tl, hits, done, "snare", PPQ, 1)).toBe(-1);
    // Lệch 0,25 giây: sai.
    expect(judgeDrumHit(tl, hits, done, "kick", PPQ / 2 + 0.25 * tickPerSec, 1)).toBe(-1);
    // Tempo chậm một nửa: cửa sổ vẫn là 0,16 giây đồng hồ thật.
    expect(judgeDrumHit(tl, hits, new Set(), "kick", 0.1 * tickPerSec * 0.5, 0.5)).toBeGreaterThanOrEqual(0);
    // Hi-hat mở và chân tính cùng mặt hi-hat.
    expect(PAD_OF.hhopen).toBe("hh");
    expect(hits[judgeDrumHit(tl, hits, new Set(), "hhopen", PPQ / 2, 1)].inst).toBe("hh");
  });
});
