import { describe, expect, it } from "vitest";
import { clampOffset } from "@/lib/audio-offsets";

describe("độ lệch beat/vocal", () => {
  it("giữ trong ±30 giây, làm tròn 3 chữ số như bản cũ", () => {
    expect(clampOffset(1.23456)).toBe(1.235);
    expect(clampOffset(-45)).toBe(-30);
    expect(clampOffset(99)).toBe(30);
    expect(clampOffset("abc")).toBe(0);
    expect(clampOffset(Infinity)).toBe(0);
  });
});
