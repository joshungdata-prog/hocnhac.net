import { describe, expect, it } from "vitest";
import { ALTO_FINGERINGS, ALTO_MAX, ALTO_MIN, altoKeys, altoReadsTrumpet, sameKeys, trumpetSounding } from "../src/sax";

describe("Alto sax fingerings", () => {
  it("covers every written note B♭3–F♯6", () => {
    for (let m = ALTO_MIN; m <= ALTO_MAX; m++) expect(ALTO_FINGERINGS[m], `midi ${m}`).toBeDefined();
    expect(altoKeys(57)).toBeNull();
    expect(altoKeys(91)).toBeNull();
  });
  it("uses standard fingerings", () => {
    expect(altoKeys(67)).toEqual(["L1", "L2", "L3"]); // G4
    expect(altoKeys(72)).toEqual(["L2"]); // C5
    expect(altoKeys(73)).toEqual([]); // C#5 open
    expect(altoKeys(79)).toEqual(["oct", "L1", "L2", "L3"]); // G5
    expect(altoKeys(85)).toEqual(["oct"]); // C#6
    expect(altoKeys(58)).toContain("lowBb");
    expect(altoKeys(88)).toEqual(["oct", "palmD", "palmEb", "sideE"]);
  });
  it("compares fingerings regardless of order", () => {
    expect(sameKeys(["L2", "L1"], ["L1", "L2"])).toBe(true);
    expect(sameKeys(["L1"], ["L1", "oct"])).toBe(false);
  });
});

describe("Alto E♭ reads a Trumpet B♭ part", () => {
  it("adds 7 semitones to the trumpet written pitch, octave key included", () => {
    // Trumpet viết C5 (72) vang B♭4 (70); Alto viết G5 (79) cũng vang B♭4.
    const r = altoReadsTrumpet(72);
    expect(r.written).toBe(79);
    expect(r.keys).toEqual(["oct", "L1", "L2", "L3"]);
    expect(trumpetSounding(72)).toBe(70);
    expect(r.written - 9).toBe(trumpetSounding(72));
  });
  it("flags notes above the alto range and shifts only when allowed", () => {
    const hi = altoReadsTrumpet(86); // D6 trumpet → A6 alto (93) vượt tầm
    expect(hi.outOfRange).toBe(true);
    expect(hi.keys).toBeNull();
    const shifted = altoReadsTrumpet(86, true);
    expect(shifted.written).toBe(81);
    expect(shifted.octave).toBe(-1);
    expect(shifted.keys).toEqual(["oct", "L1", "L2"]);
  });
  it("flags notes below the alto range", () => {
    const lo = altoReadsTrumpet(50, true); // D3 trumpet → A3 alto (57)
    expect(lo.outOfRange).toBe(true);
    expect(lo.written).toBe(69);
    expect(lo.octave).toBe(1);
  });
});
