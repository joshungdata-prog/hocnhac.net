"use client";

let shared: AudioContext | null = null;

/** Một AudioContext dùng chung cho các công cụ; chỉ tạo sau thao tác của người dùng. */
export function audioCtx(): AudioContext {
  if (!shared || shared.state === "closed") {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    shared = new C({ latencyHint: "interactive" });
  }
  if (shared.state === "suspended") void shared.resume();
  return shared;
}

export function readPref<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(`hn-tool:${key}`);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}

export function writePref(key: string, value: unknown) {
  try {
    localStorage.setItem(`hn-tool:${key}`, JSON.stringify(value));
  } catch {
    /* trình duyệt chặn lưu: bỏ qua */
  }
}
