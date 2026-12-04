"use client";

import { useEffect, useRef, useState } from "react";
import { detectPitch, freqToNote, midiName, midiToFreq, type NoteInfo } from "@hocnhac/music-engine";
import { audioCtx, readPref, writePref } from "./audio";

const PRESETS: Record<string, { label: string; strings: number[] }> = {
  free: { label: "Tự do (mọi nốt)", strings: [] },
  guitar: { label: "Guitar (E A D G B E)", strings: [40, 45, 50, 55, 59, 64] },
  ukulele: { label: "Ukulele (G C E A)", strings: [67, 60, 64, 69] },
  violin: { label: "Violin (G D A E)", strings: [55, 62, 69, 76] },
  bass: { label: "Bass (E A D G)", strings: [28, 33, 38, 43] },
};

/** Lên dây/luyện cao độ: nghe micro, dò cao độ bằng YIN, kim lệch theo cent. */
export default function Tuner() {
  const [on, setOn] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState<(NoteInfo & { freq: number }) | null>(null);
  const [a4, setA4] = useState(440);
  const [preset, setPreset] = useState("free");
  const [refMidi, setRefMidi] = useState<number | null>(null);
  const opts = useRef({ a4, preset });
  opts.current = { a4, preset };

  useEffect(() => {
    setA4(readPref("tuner.a4", 440));
    setPreset(readPref("tuner.preset", "free"));
  }, []);
  useEffect(() => {
    writePref("tuner.a4", a4);
    writePref("tuner.preset", preset);
  }, [a4, preset]);

  useEffect(() => {
    if (!on) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let raf = 0;
    const recent: number[] = [];
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      } catch {
        setErr("Không mở được micro. Hãy cho phép trình duyệt dùng micro (biểu tượng ổ khóa cạnh địa chỉ trang) rồi bấm lại.");
        setOn(false);
        return;
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      setErr("");
      const ctx = audioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      let silent = 0;
      const loop = () => {
        raf = requestAnimationFrame(loop);
        analyser.getFloatTimeDomainData(buf);
        const p = detectPitch(buf, ctx.sampleRate, { minFreq: 30, maxFreq: 2000 });
        if (!p || p.clarity < 0.8) {
          if (++silent > 40) {
            recent.length = 0;
            setNote(null);
          }
          return;
        }
        silent = 0;
        recent.push(p.freq);
        if (recent.length > 5) recent.shift();
        const freq = [...recent].sort((a, b) => a - b)[recent.length >> 1];
        const { a4: ref, preset: pr } = opts.current;
        const strings = PRESETS[pr]?.strings ?? [];
        let n = freqToNote(freq, ref);
        if (n && strings.length) {
          // Chế độ nhạc cụ: so với dây gần nhất thay vì nốt gần nhất.
          const exact = 69 + 12 * Math.log2(freq / ref);
          const target = strings.reduce((a, b) => (Math.abs(b - exact) < Math.abs(a - exact) ? b : a));
          const nm = midiName(target);
          n = { midi: target, name: nm.name, solfege: nm.solfege, octave: nm.octave, cents: Math.max(-99, Math.min(99, Math.round((exact - target) * 100))), target: midiToFreq(target, ref) };
        }
        if (n) setNote({ ...n, freq });
      };
      loop();
      (stream as MediaStream & { _cleanup?: () => void })._cleanup = () => src.disconnect();
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      if (stream) {
        (stream as MediaStream & { _cleanup?: () => void })._cleanup?.();
        stream.getTracks().forEach((t) => t.stop());
      }
      setNote(null);
    };
  }, [on]);

  const playRef = (midi: number) => {
    const ctx = audioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.value = midiToFreq(midi, a4);
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    g.gain.setValueAtTime(0.3, t + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + 2.05);
    setRefMidi(midi);
    setTimeout(() => setRefMidi((m) => (m === midi ? null : m)), 2000);
  };

  const cents = note?.cents ?? 0;
  const inTune = !!note && Math.abs(cents) <= 5;
  const strings = PRESETS[preset]?.strings ?? [];

  return (
    <div className="tool tuner">
      <div className={`tuner-face${inTune ? " good" : ""}${note ? "" : " idle"}`}>
        <div className="tuner-note">
          {note ? note.solfege : "—"}
          <span className="tuner-letter">{note ? note.name : ""}</span>
        </div>
        <div className="tuner-meter" aria-label={`Lệch ${cents} cent`}>
          {[-50, -25, 0, 25, 50].map((c) => (
            <span key={c} className="tick" style={{ left: `${50 + c}%` }}>{c > 0 ? `+${c}` : c}</span>
          ))}
          <span className="needle" style={{ left: `${50 + Math.max(-50, Math.min(50, cents))}%` }} />
        </div>
        <div className="small">
          {note ? `${note.freq.toFixed(1)} Hz · ${cents > 0 ? "+" : ""}${cents} cent · ${inTune ? "Chuẩn" : cents < 0 ? "Thấp, cần căng lên" : "Cao, cần nới xuống"}` : on ? "Đang nghe… hãy đánh/hát một nốt" : "Bấm Bật micro để bắt đầu"}
        </div>
      </div>
      <div className="tool-actions">
        <button type="button" className={`primary big${on ? " stop" : ""}`} onClick={() => setOn((v) => !v)}>
          {on ? "■ Tắt micro" : "🎤 Bật micro"}
        </button>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="tool-grid">
        <label>
          Nhạc cụ
          <select value={preset} onChange={(e) => setPreset(e.target.value)}>
            {Object.entries(PRESETS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
          </select>
        </label>
        <label>
          Chuẩn La (A4): {a4} Hz
          <input type="range" min={430} max={450} value={a4} onChange={(e) => setA4(Number(e.target.value))} />
        </label>
      </div>
      {strings.length > 0 && (
        <div className="strings">
          {strings.map((m) => (
            <button key={m} type="button" className={`ghost${note?.midi === m ? " on" : ""}${refMidi === m ? " ref" : ""}`} onClick={() => playRef(m)} title="Bấm để nghe nốt chuẩn">
              {midiName(m).name}
            </button>
          ))}
        </div>
      )}
      <p className="muted small">Bấm tên dây để nghe nốt chuẩn. Âm thanh micro chỉ xử lý trên máy bạn, không gửi đi đâu.</p>
    </div>
  );
}
