import { describe, expect, it } from "vitest";
import { detectPitch, freqToNote, metronomeTick, midiName, tapTempo } from "../src";

const sine = (freq: number, sr = 44100, n = 2048, harmonics = [1]) =>
  Float32Array.from({ length: n }, (_, i) => harmonics.reduce((s, a, h) => s + a * Math.sin((2 * Math.PI * freq * (h + 1) * i) / sr), 0) * 0.4);

describe("tuner", () => {
  it("nhận ra La 440 Hz và tên nốt", () => {
    const r = detectPitch(sine(440), 44100)!;
    expect(Math.abs(r.freq - 440)).toBeLessThan(1);
    const n = freqToNote(r.freq)!;
    expect(n.name).toBe("A4");
    expect(n.solfege).toBe("La");
    expect(Math.abs(n.cents)).toBeLessThanOrEqual(2);
  });
  it("dây đàn guitar Mi trầm 82,4 Hz có bồi âm vẫn đúng nốt", () => {
    const r = detectPitch(sine(82.41, 44100, 4096, [1, 0.8, 0.6, 0.4]), 44100)!;
    expect(freqToNote(r.freq)!.name).toBe("E2");
  });
  it("lệch cent và im lặng", () => {
    expect(freqToNote(440 * Math.pow(2, 20 / 1200))!.cents).toBe(20);
    expect(detectPitch(new Float32Array(2048), 44100)).toBeNull();
    expect(midiName(60).solfege).toBe("Đô");
  });
});

describe("đo BPM", () => {
  it("lấy trung vị và bỏ qua một lần gõ lệch", () => {
    expect(tapTempo([0, 500, 1000, 1500, 2000]).bpm).toBe(120);
    expect(tapTempo([0, 500, 1000, 1620, 2000, 2500]).bpm).toBe(120);
  });
  it("nghỉ lâu thì đếm lại", () => {
    expect(tapTempo([0, 500, 5000]).bpm).toBeNull();
    expect(tapTempo([0, 500, 5000, 5600]).bpm).toBe(100);
  });
});

describe("metronome", () => {
  it("chia phách và nhấn phách đầu", () => {
    const cfg = { bpm: 120, beats: 3, subdivision: 2 };
    expect(metronomeTick(cfg, 0)).toMatchObject({ time: 0, kind: "accent", bar: 0 });
    expect(metronomeTick(cfg, 1)).toMatchObject({ time: 0.25, kind: "sub" });
    expect(metronomeTick(cfg, 2)).toMatchObject({ time: 0.5, kind: "beat", beat: 1 });
    expect(metronomeTick(cfg, 6)).toMatchObject({ time: 1.5, kind: "accent", bar: 1 });
  });
});
