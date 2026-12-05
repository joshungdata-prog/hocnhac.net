"use client";
/**
 * Band Studio: tổng phổ band, đệm hát, backing track (port từ lesson-modules/band của web cũ).
 * - "Luyện theo bản nhạc": phát theo MusicXML, kèm beat/vocal có sẵn đã căn theo ô nhịp.
 * - "Tự tạo backing": Intro, Verse, Chorus… với trống, bass, hợp âm tự sinh; đổi tempo và tông thoải mái.
 * Giáo viên căn beat/vocal bằng sóng âm và lưu độ lệch cho bài; xuất backing thành file WAV.
 */
import StudioControls from "../StudioControls";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  blankBandScore, buildBars, chordLabel, CountVoice, countInPlan, defaultProgression, detectOnset, encodeWav, extractMxl, flatPreferred, FLAT_NAMES, generateBand,
  isZip, parseBandScore, parseProgression, sectionPresets, SECTIONS, SHARP_NAMES, woodClick,
  type Bar, type BandConfig, type BandScore, type BandStyle, type CompMode, type Section, type SectionType,
} from "@hocnhac/music-engine";
import { DrumSampler } from "@/components/lesson/drum/sampler";
import { BUSES, flattenEvents, makeBuses, playEvent, type Buses, type BusKey, type FlatEvent } from "./synth";

export interface BandProps {
  lessonId: string;
  title: string;
  /** Tempo gốc của bài (cũng là tempo của file beat/vocal), 0 nếu bài chưa đặt. */
  tempo: number;
  xmlUrl: string | null;
  beatUrl: string | null;
  vocalUrl: string | null;
  offsets: { beat: number; demo: number } | null;
  /** beat_offset / vocal_offset trong cấu hình module cũ (dùng khi bài chưa lưu độ lệch). */
  moduleOffsets?: { beat?: number; vocal?: number };
  /** Admin / giáo viên: hiện tab Căn Beat/Vocal. */
  staff: boolean;
}

const STYLES: [BandStyle, string][] = [["pop", "Pop (nhịp 4)"], ["ballad", "Ballad / Thánh ca"], ["rock", "Rock"], ["bossa", "Bossa nova"], ["march", "Hành khúc"]];
const COMPS: [CompMode, string][] = [["auto", "Tự động theo phong cách"], ["pad", "Pad (nền kéo dài)"], ["strum", "Rải / quạt"], ["arp", "Arpeggio"], ["off", "Tắt"]];
const BUS_LABEL: Record<BusKey, string> = { drums: "🥁 Trống", bass: "🎸 Bass", comp: "🎹 Hợp âm (đệm)", parts: "🎼 Bè tổng phổ", beat: "🎶 Beat (file)", vocal: "🎤 Vocal (file)", voice: "🗣 Giọng đếm", click: "⏱ Metronome" };
const MIX_DEF: Record<BusKey, number> = { drums: 0.8, bass: 0.85, comp: 0.5, parts: 0.7, beat: 0.9, vocal: 0.9, voice: 1, click: 0.5 };
const TABS = [["mix", "🎚 Âm lượng"], ["arr", "🧩 Cấu trúc"], ["style", "🥁 Phong cách"], ["align", "📐 Căn Beat/Vocal"], ["parts", "🎺 Bè"], ["out", "⬇ Xuất"]] as const;
type Tab = (typeof TABS)[number][0];
const SEC_TYPES = (Object.keys(SECTIONS) as SectionType[]).filter((k) => k !== "song");
const DRUM_LEVELS: [number | null, string][] = [[null, "Theo đoạn"], [0, "Không"], [1, "Nhẹ"], [2, "Vừa"], [3, "Mạnh"]];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** Các lựa chọn được nhớ cho từng bài (trên máy này). */
interface Settings {
  mode: "score" | "arrange";
  startBar: number;
  endBar: number;
  startIdx: number;
  loop: boolean;
  bpm: number;
  shift: number;
  style: BandStyle;
  comp: CompMode;
  countBars: number;
  voice: "voice" | "click" | "off";
  click: boolean;
  ending: boolean;
  prog: string;
  sections: Section[];
  mix: Record<BusKey, number>;
  mute: Partial<Record<BusKey, boolean>>;
  solo: BusKey | "";
  partsOn: Record<string, boolean>;
}
const SAVE_KEYS: (keyof Settings)[] = ["mode", "startBar", "endBar", "startIdx", "loop", "bpm", "shift", "style", "comp", "countBars", "voice", "click", "ending", "prog", "sections", "mix", "mute", "solo", "partsOn"];

interface AudioFile {
  buf: AudioBuffer | null;
  err: string;
  loading: Promise<AudioBuffer | null> | null;
}
interface Session {
  buses: Buses;
  timer: ReturnType<typeof setInterval>;
  raf: number;
  end: ReturnType<typeof setTimeout>;
  sources: AudioScheduledSourceNode[];
  stopCount: (() => void)[];
}

export default function BandStudio(p: BandProps) {
  const [score, setScore] = useState<BandScore | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [st, setSt] = useState<Settings | null>(null);
  const [tab, setTab] = useState<Tab>("mix");
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState("Sẵn sàng");
  const [nowIdx, setNowIdx] = useState(-1);
  const [, setFilesTick] = useState(0);
  // Căn beat/vocal (không nhớ trong máy: độ lệch thật lưu cho bài).
  const baseBpm = Math.round(p.tempo || score?.bpm || 90) || 90;
  const [fileBpm, setFileBpm] = useState(0);
  const [beatOffset, setBeatOffset] = useState(() => Number(p.offsets?.beat ?? p.moduleOffsets?.beat ?? 0) || 0);
  const [vocalOffset, setVocalOffset] = useState(() => Number(p.offsets?.demo ?? p.moduleOffsets?.vocal ?? p.offsets?.beat ?? 0) || 0);
  const [vocalLink, setVocalLink] = useState(() => !(p.offsets && p.offsets.demo !== p.offsets.beat) && p.moduleOffsets?.vocal == null);
  const [track, setTrack] = useState<"beat" | "vocal">(p.beatUrl ? "beat" : "vocal");
  const [marker, setMarker] = useState<number | null>(null);
  const [view, setView] = useState({ start: 0, span: 20 });
  const [markBar, setMarkBar] = useState(1);
  const [pvFrom, setPvFrom] = useState(1);
  const [alignMsg, setAlignMsg] = useState("");
  const [saveMsg, setSaveMsg] = useState("");
  const [exp, setExp] = useState<{ parts: boolean; beat: boolean; vocal: boolean }>({ parts: false, beat: false, vocal: false });
  const [expMsg, setExpMsg] = useState("");
  const [expLink, setExpLink] = useState<{ url: string; name: string } | null>(null);
  const [addType, setAddType] = useState<SectionType>("verse");

  const ctxRef = useRef<AudioContext | null>(null);
  const drumsRef = useRef<{ sampler: DrumSampler; input: GainNode; loaded: Promise<number> } | null>(null);
  const voiceRef = useRef<CountVoice | null>(null);
  const files = useRef<Record<"beat" | "vocal", AudioFile>>({ beat: { buf: null, err: "", loading: null }, vocal: { buf: null, err: "", loading: null } });
  const sess = useRef<Session | null>(null);
  const posRef = useRef<HTMLSpanElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stRef = useRef(st);
  stRef.current = st;
  const lsKey = `hn-band:${p.lessonId}`;
  const fBpm = fileBpm || baseBpm;

  // ---------- Đọc bản nhạc + cài đặt ----------
  useEffect(() => {
    let dead = false;
    (async () => {
      let S: BandScore;
      let err = "";
      if (!p.xmlUrl) S = blankBandScore(p.tempo);
      else {
        try {
          const r = await fetch(p.xmlUrl);
          if (!r.ok) throw new Error(`mã ${r.status}`);
          const bytes = new Uint8Array(await r.arrayBuffer());
          const txt = isZip(bytes) ? extractMxl(bytes) : new TextDecoder().decode(bytes);
          const doc = new DOMParser().parseFromString(txt, "application/xml");
          if (doc.getElementsByTagName("parsererror").length || !/score-partwise/.test(txt)) throw new Error("file không phải MusicXML dạng partwise");
          S = parseBandScore(doc);
        } catch (e) {
          S = blankBandScore(p.tempo);
          err = `Không đọc được MusicXML (${e instanceof Error ? e.message : "lỗi"}). Vẫn dùng được chế độ Tự tạo backing.`;
        }
      }
      if (dead) return;
      const bpm = Math.round(p.tempo || S.bpm) || 90;
      const s: Settings = {
        mode: "score", startBar: 1, endBar: 0, startIdx: 0, loop: false, bpm, shift: 0, style: "pop", comp: "auto", countBars: 1, voice: "voice", click: false, ending: true, prog: "",
        sections: sectionPresets("basic", S), mix: { ...MIX_DEF }, mute: {}, solo: "", partsOn: {},
      };
      // Có beat thì beat đã có trống/bass: tắt phần tự sinh cho khỏi chồng tiếng.
      if (p.beatUrl) s.mute = { drums: true, bass: true, comp: true };
      try {
        const saved = JSON.parse(localStorage.getItem(lsKey) ?? "null") as Partial<Settings> | null;
        if (saved && typeof saved === "object") for (const k of SAVE_KEYS) if (saved[k] !== undefined) (s as unknown as Record<string, unknown>)[k] = saved[k];
      } catch {
        /* không đọc được bộ nhớ máy: dùng mặc định */
      }
      s.mix = { ...MIX_DEF, ...s.mix };
      for (const part of S.parts) if (s.partsOn[part.id] === undefined) s.partsOn[part.id] = !p.beatUrl;
      if (S.blank) s.mode = "arrange";
      s.startBar = clamp(s.startBar || 1, 1, S.measures.length);
      const one = S.measures.findIndex((m) => m.n === "1");
      if (one > 0) {
        setMarkBar(one + 1);
        setPvFrom(one + 1);
      }
      setScore(S);
      setLoadErr(err);
      setSt(s);
    })();
    return () => {
      dead = true;
    };
  }, [p.xmlUrl, p.tempo, p.beatUrl, lsKey]);

  useEffect(() => {
    if (!st) return;
    try {
      const o: Record<string, unknown> = {};
      for (const k of SAVE_KEYS) o[k] = st[k];
      localStorage.setItem(lsKey, JSON.stringify(o));
    } catch {
      /* bộ nhớ máy bị chặn: bỏ qua */
    }
  }, [st, lsKey]);

  const set = useCallback((patch: Partial<Settings>) => setSt((s) => (s ? { ...s, ...patch } : s)), []);

  const cfg = useMemo((): BandConfig | null => (st ? { mode: st.mode, startBar: st.startBar, endBar: st.endBar, sections: st.sections, prog: st.prog, bpm: st.bpm, shift: st.shift, style: st.style, comp: st.comp, ending: st.ending } : null), [st]);
  const chart = useMemo<Bar[]>(() => (score && cfg ? buildBars(score, { ...cfg, startBar: 1, endBar: 0 }) : []), [score, cfg]);
  const flat = score && st ? flatPreferred(score.fifths, st.shift) : false;
  const fileUsable = useCallback((k: "beat" | "vocal", s: Settings | null = stRef.current) => !!(k === "beat" ? p.beatUrl : p.vocalUrl) && !!s && s.mode === "score" && Math.abs(s.bpm - fBpm) <= 0.5, [p.beatUrl, p.vocalUrl, fBpm]);
  const trackOff = useCallback((k: "beat" | "vocal") => (k === "vocal" && !vocalLink ? vocalOffset : beatOffset), [vocalLink, vocalOffset, beatOffset]);

  // ---------- Âm thanh ----------
  const ensureCtx = useCallback(() => {
    if (!ctxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new Ctx({ latencyHint: "interactive" });
    }
    return ctxRef.current;
  }, []);

  const loadFile = useCallback((k: "beat" | "vocal") => {
    const url = k === "beat" ? p.beatUrl : p.vocalUrl;
    const f = files.current[k];
    if (!url) return Promise.resolve(null);
    if (f.buf) return Promise.resolve(f.buf);
    if (!f.loading) {
      const ctx = ensureCtx();
      f.loading = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(r.status === 404 ? "chưa có file" : `mã ${r.status}`);
          return r.arrayBuffer();
        })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((b) => {
          f.buf = b;
          f.err = "";
          setFilesTick((x) => x + 1);
          return b;
        })
        .catch((e) => {
          f.err = e instanceof Error ? e.message : String(e);
          f.loading = null;
          setFilesTick((x) => x + 1);
          return null;
        });
    }
    return f.loading;
  }, [p.beatUrl, p.vocalUrl, ensureCtx]);

  const applyMix = useCallback((s: Settings | null = stRef.current, preview = false) => {
    const b = sess.current?.buses;
    if (!b || !s) return;
    for (const k of BUSES) {
      let g = s.mix[k] ?? 1;
      if (s.solo) g = s.solo === k ? g : 0;
      else if (s.mute[k]) g = 0;
      if ((k === "beat" || k === "vocal") && !preview && !fileUsable(k, s)) g = 0;
      b[k].gain.setTargetAtTime(g, b[k].context.currentTime, 0.015);
    }
  }, [fileUsable]);
  const previewRef = useRef(false);
  useEffect(() => applyMix(st, previewRef.current), [st, applyMix]);

  const stop = useCallback(() => {
    const s = sess.current;
    sess.current = null;
    previewRef.current = false;
    if (s) {
      clearInterval(s.timer);
      clearTimeout(s.end);
      cancelAnimationFrame(s.raf);
      for (const src of s.sources) {
        try {
          src.stop();
        } catch {
          /* đã dừng */
        }
      }
      s.stopCount.forEach((f) => f());
      drumsRef.current?.sampler.stopAll();
      try {
        drumsRef.current?.input.disconnect();
        s.buses.master.disconnect();
      } catch {
        /* đã ngắt */
      }
    }
    setPlaying(false);
    setNowIdx(-1);
    setPos("Sẵn sàng");
  }, []);
  useEffect(() => () => {
    stop();
    void ctxRef.current?.close().catch(() => undefined);
  }, [stop]);

  const play = useCallback(async (pv?: { from: number; n: number }) => {
    const s0 = stRef.current;
    if (!score || !s0 || !cfg) return;
    stop();
    const ctx = ensureCtx();
    await ctx.resume().catch(() => undefined);
    if (!drumsRef.current) {
      const input = ctx.createGain();
      const sampler = new DrumSampler(ctx, "/audio/drum-standard/", input);
      drumsRef.current = { sampler, input, loaded: sampler.load() };
    }
    if (!voiceRef.current) voiceRef.current = new CountVoice(ctx, "/audio/count-voice/");
    const need: Promise<unknown>[] = [drumsRef.current.loaded];
    if (!pv && s0.countBars > 0 && s0.voice === "voice") need.push(voiceRef.current.load().catch(() => false));
    for (const k of ["beat", "vocal"] as const) if (pv || fileUsable(k, s0)) need.push(loadFile(k));
    setPos("Đang tải âm thanh…");
    setPlaying(true);
    await Promise.all(need);
    const s = stRef.current ?? s0;
    let c: BandConfig = { ...cfg };
    if (pv) c = { ...c, mode: "score", startBar: pv.from, endBar: pv.from + pv.n - 1, bpm: fBpm };
    const all = buildBars(score, c);
    if (!all.length) {
      setPlaying(false);
      setPos("Không có ô nhịp để phát.");
      return;
    }
    const startIdx = !pv && c.mode === "arrange" ? clamp(s.startIdx | 0, 0, all.length - 1) : 0;
    const base = all[startIdx].qStart;
    const bs = all.slice(startIdx).map((b) => ({ ...b, qStart: b.qStart - base }));
    const ev = generateBand(score, bs, c);
    const first = bs[0];
    const spq = 60 / c.bpm;
    const unitSec = (4 / first.beatType) * spq;
    const plan = countInPlan(first.beats, first.beatType, unitSec);
    const nCount = pv || s.voice === "off" ? 0 : s.countBars;
    const countSec = nCount * plan.beats * unitSec;
    const t0 = ctx.currentTime + 0.25;
    const songT = t0 + countSec;
    const reps = s.loop && !pv ? Math.min(40, Math.max(1, Math.ceil(600 / Math.max(1, ev.total)))) : 1;

    const buses = makeBuses(ctx, ctx.destination);
    drumsRef.current.input.connect(buses.drums);
    const session: Session = { buses, timer: 0 as unknown as ReturnType<typeof setInterval>, raf: 0, end: 0 as unknown as ReturnType<typeof setTimeout>, sources: [], stopCount: [] };
    sess.current = session;
    previewRef.current = !!pv;
    applyMix(s, !!pv);

    // Đếm vào: một giọng cho cả phần đếm (cùng bản nói cho mọi chữ, kể cả "and").
    if (nCount > 0) {
      const hits = plan.hits.filter((h) => h.offset < nCount * plan.beats);
      const deadline = t0 + countSec;
      const words = hits.map((h, i) => {
        const at = t0 + h.offset * unitSec;
        const nextAt = i + 1 < hits.length ? t0 + hits[i + 1].offset * unitSec : deadline;
        return { at, h, word: h.subdivision ? "and" : h.number ? CountVoice.wordFor(h.number) : "", slot: nextAt - at - 0.015 };
      });
      const voice = s.voice === "voice" && voiceRef.current.ready ? voiceRef.current : null;
      const variant = voice?.chooseVariant(words.filter((w) => w.word && w.h.offset < plan.beats).map((w) => ({ word: w.word, slot: 0.86 * w.h.span * unitSec }))) ?? null;
      for (const { at, h, word, slot } of words) {
        const k = woodClick(ctx, at, h.accent ? 0.2 : 0.14, buses.voice);
        session.stopCount.push(() => k.stop());
        if (!voice || !variant || !word) continue;
        const r = voice.say(at, h.subdivision ? "and" : h.number!, variant, h.subdivision ? 0.9 : h.accent ? 1.15 : 1.05, slot, buses.voice);
        if (r) session.stopCount.push(() => r.stop());
      }
    }

    const events: FlatEvent[] = pv ? flattenEvents(ev, [], {}, true, false) : flattenEvents(ev, score.parts, s.partsOn, s.click, true);
    const drums = drumsRef.current.sampler;
    const scheduleFiles = (k: number) => {
      if (first.src == null) return;
      const tk = songT + k * ev.total;
      for (const kind of ["beat", "vocal"] as const) {
        const buf = files.current[kind].buf;
        if (!buf || !(pv || fileUsable(kind, s))) continue;
        let when = tk, off = trackOff(kind) + (score.measures[first.src].qStart * 60) / fBpm, dur = ev.total;
        if (off < 0) {
          when -= off;
          dur += off;
          off = 0;
        }
        dur = Math.min(dur, buf.duration - off);
        if (dur <= 0) continue;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(buses[kind]);
        src.start(Math.max(ctx.currentTime, when), off, dur);
        session.sources.push(src);
      }
    };
    let idx = 0, rep = 0, fileRep = 0;
    const pump = () => {
      const horizon = ctx.currentTime + 0.3;
      while (fileRep < reps && songT + fileRep * ev.total < horizon + 0.5) scheduleFiles(fileRep++);
      while (rep < reps && events.length) {
        const e = events[idx];
        const t = songT + rep * ev.total + e.t;
        if (t > horizon) break;
        if (t >= ctx.currentTime - 0.02) playEvent(ctx, buses, e, t, drums);
        if (++idx >= events.length) {
          idx = 0;
          rep++;
        }
      }
    };
    pump();
    session.timer = setInterval(pump, 60);
    session.end = setTimeout(() => sess.current === session && stop(), (songT - ctx.currentTime + ev.total * reps + 1.2) * 1000);
    let last = -2;
    const tick = () => {
      if (sess.current !== session) return;
      const now = ctx.currentTime - songT;
      let label: string, hi = -1;
      if (now < 0) label = "Đếm nhịp…";
      else {
        const rel = now % Math.max(0.001, ev.total);
        let i = 0;
        for (let j = 0; j < ev.barT.length; j++) {
          if (ev.barT[j] <= rel + 1e-6) i = j;
          else break;
        }
        const b = bs[i];
        label = `Ô ${b.src != null ? score.measures[b.src].n : "—"} · ${b.type === "song" ? "Bản nhạc" : SECTIONS[b.type].label} · ${i + 1}/${bs.length}`;
        hi = pv ? -1 : c.mode === "score" ? b.src ?? -1 : i + startIdx;
      }
      if (posRef.current) posRef.current.textContent = label;
      if (hi !== last) {
        last = hi;
        setNowIdx(hi);
      }
      session.raf = requestAnimationFrame(tick);
    };
    setPos("Đếm nhịp…");
    tick();
  }, [score, cfg, stop, ensureCtx, fileUsable, loadFile, applyMix, trackOff, fBpm]);

  // ---------- Căn Beat / Vocal ----------
  const hasFiles = !!(p.beatUrl || p.vocalUrl);
  useEffect(() => {
    if (tab !== "align" || !hasFiles) return;
    void Promise.all([loadFile("beat"), loadFile("vocal")]).then(() => {
      const f = files.current;
      setAlignMsg([f.beat.err && p.beatUrl && `Beat: ${f.beat.err}`, f.vocal.err && p.vocalUrl && `Vocal: ${f.vocal.err}`].filter(Boolean).join(" · "));
    });
  }, [tab, hasFiles, loadFile, p.beatUrl, p.vocalUrl]);

  const alignBuf = files.current[track].buf ?? files.current.beat.buf ?? files.current.vocal.buf;
  const drawWave = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv || !score) return;
    const W = cv.clientWidth || 600, H = 120, dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr;
    cv.height = H * dpr;
    const g = cv.getContext("2d");
    if (!g) return;
    g.scale(dpr, dpr);
    g.clearRect(0, 0, W, H);
    const buf = alignBuf;
    if (!buf) {
      g.fillStyle = "#8896aa";
      g.font = "13px system-ui";
      g.fillText("Đang tải / chưa có file âm thanh…", 12, 64);
      return;
    }
    const span = Math.min(view.span, buf.duration), v0 = clamp(view.start, 0, Math.max(0, buf.duration - span));
    const data = buf.getChannelData(0), sr = buf.sampleRate, spp = (span * sr) / W, stride = Math.max(1, Math.floor(spp / 40));
    g.fillStyle = "#8db4f0";
    for (let x = 0; x < W; x++) {
      const i0 = Math.floor(v0 * sr + x * spp), i1 = Math.min(data.length, Math.floor(i0 + spp));
      let mn = 0, mx = 0;
      for (let i = i0; i < i1; i += stride) {
        const v = data[i];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      g.fillRect(x, H / 2 - (mx * H) / 2, 1, Math.max(1, ((mx - mn) * H) / 2));
    }
    const off = trackOff(track);
    g.font = "10px system-ui";
    score.measures.forEach((M, i) => {
      const t = off + (M.qStart * 60) / fBpm;
      if (t < v0 || t > v0 + span) return;
      const x = ((t - v0) / span) * W;
      g.strokeStyle = "#0f8b8d";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
      if (span <= 60 || i % 4 === 0) {
        g.fillStyle = "#0f8b8d";
        g.fillText(M.n, x + 2, 10);
      }
    });
    if (marker != null && marker >= v0 && marker <= v0 + span) {
      const x = ((marker - v0) / span) * W;
      g.strokeStyle = "#d93025";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
  }, [alignBuf, view, marker, score, trackOff, track, fBpm]);
  useEffect(() => {
    if (tab === "align") drawWave();
  }, [tab, drawWave]);
  useEffect(() => {
    if (tab !== "align") return;
    const on = () => drawWave();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, [tab, drawWave]);

  const setOff = (v: number) => {
    const r = Math.round(clamp(v, -30, 30) * 1000) / 1000;
    if (track === "vocal" && !vocalLink) setVocalOffset(r);
    else setBeatOffset(r);
  };
  const saveOffsets = async () => {
    setSaveMsg("Đang lưu…");
    try {
      const demo = vocalLink ? beatOffset : vocalOffset;
      const r = await fetch(`/api/bai-hoc/${encodeURIComponent(p.lessonId)}/do-lech`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ beat: beatOffset, demo }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(j.error || `mã ${r.status}`);
      setSaveMsg(`Đã lưu. Trình phát bản nhạc và Band Studio dùng độ lệch này khi mở lại bài.${Math.min(beatOffset, demo) < 0 ? " (Trình phát bản nhạc chỉ dùng được độ lệch từ 0 trở lên.)" : ""}`);
    } catch (e) {
      setSaveMsg(`Không lưu được: ${e instanceof Error ? e.message : "lỗi"}`);
    }
  };

  // ---------- Xuất WAV ----------
  const exportWav = async () => {
    if (!score || !cfg || !st) return;
    const O = window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!O) {
      setExpMsg("Trình duyệt không hỗ trợ xuất file.");
      return;
    }
    setExpMsg("Đang tạo file…");
    setExpLink(null);
    try {
      const bs = buildBars(score, cfg);
      if (!bs.length) throw new Error("không có ô nhịp");
      const ev = generateBand(score, bs, cfg);
      const sr = 44100;
      const oc = new O(2, Math.ceil((ev.total + 2.5) * sr), sr);
      const mb = makeBuses(oc, oc.destination);
      for (const k of BUSES) mb[k].gain.value = st.mix[k] ?? 1;
      const drums = new DrumSampler(oc as unknown as AudioContext, "/audio/drum-standard/", mb.drums);
      await drums.load();
      const partsOn = exp.parts ? st.partsOn : {};
      for (const e of flattenEvents(ev, score.parts, partsOn, false, true)) playEvent(oc, mb, e, e.t, drums);
      if (bs[0].src != null && st.mode === "score" && Math.abs(st.bpm - fBpm) <= 0.5) {
        for (const kind of ["beat", "vocal"] as const) {
          if (!exp[kind]) continue;
          const b = await loadFile(kind);
          if (!b) continue;
          let off = trackOff(kind) + (score.measures[bs[0].src].qStart * 60) / fBpm, when = 0, dur = ev.total;
          if (off < 0) {
            when = -off;
            dur += off;
            off = 0;
          }
          dur = Math.min(dur, b.duration - off);
          if (dur > 0) {
            const s = oc.createBufferSource();
            s.buffer = b;
            s.connect(mb[kind]);
            s.start(when, off, dur);
          }
        }
      }
      const out = await oc.startRendering();
      const wav = encodeWav([out.getChannelData(0), out.getChannelData(1)], out.sampleRate);
      const url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
      const name = `${(p.title || "backing").replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40) || "backing"}-${st.bpm}bpm.wav`;
      setExpLink((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { url, name };
      });
      setExpMsg(`Xong · ${Math.round(out.duration)} giây.`);
    } catch (e) {
      setExpMsg(`Không xuất được: ${e instanceof Error ? e.message : "lỗi"}`);
    }
  };

  if (!score || !st || !cfg) return <div className="band-studio"><p className="muted">Đang đọc bản nhạc…</p></div>;

  const S = score;
  const keyName = (flat ? FLAT_NAMES : SHARP_NAMES)[mod12(S.fifths * 7 + (S.mode === "minor" ? 9 : 0) + st.shift)] + (S.mode === "minor" ? "m" : "");
  const totalSec = chart.length ? Math.round(((chart[chart.length - 1].qStart + chart[chart.length - 1].qLen) * 60) / st.bpm) : 0;
  const progBad = parseProgression(st.prog).bad;
  const tempoOff = !!p.beatUrl && Math.abs(st.bpm - fBpm) > 0.5;
  /** Ô nhịp theo số in trên bản nhạc (có ô lấy đà số 0); trả về thứ tự 1…n mà bộ máy dùng. */
  const barOf = (n: number) => {
    const i = S.measures.findIndex((m) => m.n === String(n));
    return i >= 0 ? i + 1 : clamp(n, 1, S.measures.length);
  };
  const numOf = (idx: number) => {
    const n = Number(S.measures[clamp(idx, 1, S.measures.length) - 1]?.n);
    return Number.isFinite(n) ? n : idx;
  };
  const minNo = numOf(1), maxNo = numOf(S.measures.length);
  const setSection = (i: number, patch: Partial<Section>) => set({ sections: st.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const fileState = (k: "beat" | "vocal") => (k === "beat" ? p.beatUrl : p.vocalUrl) ? (files.current[k].buf ? "✓ đã tải" : files.current[k].err ? `chưa mở được (${files.current[k].err})` : "có") : "không";
  const visibleTabs = TABS.filter(([k]) => k !== "align" || p.staff);

  return (
    <div className="band-studio">
      {loadErr && <p className="err">{loadErr}</p>}
      <div className="bd-chips">
        <span className={`bd-chip${S.blank ? " warn" : ""}`}>{S.blank ? "Chưa có MusicXML" : `MusicXML · ${S.measures.length} ô · ${S.beats}/${S.beatType} · Tông ${keyName}`}</span>
        <span className={`bd-chip${S.hasChords ? "" : " off"}`}>{S.hasChords ? "Có hợp âm trong bản nhạc" : "Chưa có hợp âm → dùng vòng hợp âm"}</span>
        <span className={`bd-chip${p.beatUrl ? (files.current.beat.err ? " warn" : "") : " off"}`}>Beat {fileState("beat")}</span>
        <span className={`bd-chip${p.vocalUrl ? (files.current.vocal.err ? " warn" : "") : " off"}`}>Vocal {fileState("vocal")}</span>
        {tempoOff && <span className="bd-chip warn">Tempo khác file ({fBpm}): beat/vocal tạm tắt</span>}
      </div>

      <StudioControls
        ready
        playing={playing}
        stopStyle
        pauseLabel="Dừng"
        onPlay={() => (playing ? stop() : void play())}
        onRestart={() => { stop(); set(st.mode === "score" ? { startBar: 1 } : { startIdx: 0 }); }}
        onPrev={st.mode === "score" ? () => set({ startBar: Math.max(1, st.startBar - 1) }) : undefined}
        onNext={st.mode === "score" ? () => set({ startBar: Math.min(S.measures.length, st.startBar + 1) }) : undefined}
        tools={<span className="bd-pos" ref={posRef} aria-live="off">{pos}</span>}
        tempo={{ value: st.bpm, min: 40, max: 200, base: baseBpm, onChange: (v) => set({ bpm: v }) }}
        metronome={{ on: st.click, set: (v) => set({ click: v }) }}
        countIn={{ on: st.countBars > 0, set: (v) => set({ countBars: v ? Math.max(1, st.countBars) || 1 : 0 }), label: st.countBars === 2 ? "Đếm vào 2 ô" : "Đếm vào" }}
        beat={p.beatUrl ? { on: !st.mute.beat, set: (v) => set({ mute: { ...st.mute, beat: !v } }) } : null}
        options={(
          <label className="sc-check">Tông
            <select value={st.shift} onChange={(e) => { stop(); set({ shift: Number(e.target.value) }); }}>
              {Array.from({ length: 13 }, (_, i) => i - 6).map((i) => <option key={i} value={i}>{i > 0 ? "+" : ""}{i} cung</option>)}
            </select>
          </label>
        )}
        mixer={{ open: tab === "mix", toggle: () => setTab("mix") }}
      />

      <div className="bd-modes" role="radiogroup" aria-label="Chế độ">
        <button type="button" role="radio" aria-checked={st.mode === "score"} className={st.mode === "score" ? "on" : ""} disabled={S.blank} onClick={() => { stop(); set({ mode: "score" }); }}>
          <b>Luyện theo bản nhạc</b><small>Beat / vocal có sẵn căn theo MusicXML</small>
        </button>
        <button type="button" role="radio" aria-checked={st.mode === "arrange"} className={st.mode === "arrange" ? "on" : ""} onClick={() => { stop(); set({ mode: "arrange", mute: { ...st.mute, drums: false, bass: false, comp: false } }); }}>
          <b>Tự tạo backing</b><small>Intro · Verse · Chorus · Outro</small>
        </button>
      </div>

      <div className="bd-row">
        {st.mode === "score" && (
          <>
            <label className="bd-field">Từ ô <input type="number" min={minNo} max={maxNo} value={numOf(st.startBar)} onChange={(e) => e.target.value !== "" && set({ startBar: barOf(Number(e.target.value)) })} /></label>
            <label className="bd-field">đến ô <input type="number" min={minNo} max={maxNo} value={st.endBar ? numOf(st.endBar) : ""} placeholder="hết" onChange={(e) => { const v = e.target.value === "" ? 0 : barOf(Number(e.target.value)); set({ endBar: v && v < st.startBar ? st.startBar : v }); }} /></label>
          </>
        )}
        <label className="bd-field"><input type="checkbox" checked={st.loop} onChange={(e) => set({ loop: e.target.checked })} /> Lặp</label>
        <span className="muted small">{chart.length} ô · {totalSec} giây{st.mode === "arrange" ? " · chạm một ô để bắt đầu từ đó" : ""}</span>
      </div>

      <div className="bd-chart" role="list" aria-label="Bảng hợp âm">
        {chart.map((b, i) => {
          const labels = b.chords.slice().sort((x, y) => x.q - y.q).map((ch) => chordLabel(ch, st.shift, flat)).filter((x, j, a) => j === 0 || x !== a[j - 1]);
          const start = st.mode === "score" ? b.src != null && b.src + 1 === st.startBar : i === st.startIdx;
          return (
            <button type="button" role="listitem" key={i} className={`bd-cell t-${b.type}${start ? " start" : ""}${nowIdx === i ? " now" : ""}`}
              onClick={() => (st.mode === "score" ? b.src != null && set({ startBar: b.src + 1 }) : set({ startIdx: i }))}
              aria-label={`Ô ${b.src != null ? S.measures[b.src].n : i + 1}: ${labels.join(" ") || "không có hợp âm"}`}>
              {b.first && st.mode === "arrange" && <em>{SECTIONS[b.type].label}</em>}
              <i>{b.src != null ? S.measures[b.src].n : "·"}</i>
              {labels.join(" ")}
            </button>
          );
        })}
      </div>

      <nav className="bd-tabs" role="tablist">
        {visibleTabs.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label}</button>)}
      </nav>

      {tab === "mix" && (
        <div className="bd-pane" role="tabpanel">
          {BUSES.map((k) => {
            const dis = (k === "beat" || k === "vocal") && !fileUsable(k, st);
            return (
              <div key={k} className={`bd-mrow${dis ? " dis" : ""}`}>
                <span>{BUS_LABEL[k]}</span>
                <button type="button" className={st.mute[k] ? "on" : ""} aria-pressed={!!st.mute[k]} title="Tắt tiếng" onClick={() => set({ mute: { ...st.mute, [k]: !st.mute[k] } })}>M</button>
                <button type="button" className={st.solo === k ? "on" : ""} aria-pressed={st.solo === k} title="Chỉ nghe track này" onClick={() => set({ solo: st.solo === k ? "" : k })}>S</button>
                <input type="range" min={0} max={1.2} step={0.01} value={st.mix[k]} aria-label={`Âm lượng ${BUS_LABEL[k]}`} onChange={(e) => set({ mix: { ...st.mix, [k]: Number(e.target.value) } })} />
              </div>
            );
          })}
          <div className="bd-row">
            <label className="bd-field">Đếm nhịp
              <select value={st.countBars} onChange={(e) => set({ countBars: Number(e.target.value) })}><option value={0}>Không</option><option value={1}>1 ô</option><option value={2}>2 ô</option></select>
            </label>
            <label className="bd-field">Tiếng đếm
              <select value={st.voice} onChange={(e) => set({ voice: e.target.value as Settings["voice"] })}><option value="voice">Giọng đọc</option><option value="click">Chỉ tiếng gõ</option><option value="off">Tắt</option></select>
            </label>
            <label className="bd-field"><input type="checkbox" checked={st.click} onChange={(e) => set({ click: e.target.checked })} /> Metronome khi chơi</label>
          </div>
        </div>
      )}

      {tab === "arr" && (
        <div className="bd-pane" role="tabpanel">
          <div className="bd-row">
            <span className="muted small">Mẫu:</span>
            {([["basic", "Đệm hát cơ bản"], ["hymn", "Thánh ca"], ["band", "Band đầy đủ"]] as const).map(([k, l]) => (
              <button key={k} type="button" className="bd-mini" onClick={() => { stop(); set({ sections: sectionPresets(k, S), mode: "arrange", startIdx: 0, mute: { ...st.mute, drums: false, bass: false, comp: false } }); }}>{l}</button>
            ))}
          </div>
          {st.sections.map((s, i) => (
            <div key={i} className="bd-sec">
              <label>Đoạn<select value={s.type} onChange={(e) => setSection(i, { type: e.target.value as SectionType })}>{SEC_TYPES.map((k) => <option key={k} value={k}>{SECTIONS[k].label}</option>)}</select></label>
              <label>Số ô<input type="number" min={1} max={64} value={s.bars} onChange={(e) => setSection(i, { bars: clamp(Number(e.target.value) || 1, 1, 64) })} /></label>
              <label>Nguồn hợp âm<select value={s.src} disabled={S.blank} onChange={(e) => setSection(i, { src: e.target.value as Section["src"] })}><option value="prog">Vòng hợp âm</option><option value="score">Theo bản nhạc</option></select></label>
              {s.src === "score"
                ? <label>Từ ô số<input type="number" min={minNo} max={maxNo} value={numOf(s.from)} onChange={(e) => e.target.value !== "" && setSection(i, { from: barOf(Number(e.target.value)) })} /></label>
                : <label>Vòng riêng<input type="text" value={s.prog} placeholder="mặc định" onChange={(e) => setSection(i, { prog: e.target.value })} /></label>}
              <label>Trống<select value={String(s.drums)} onChange={(e) => setSection(i, { drums: e.target.value === "null" ? null : Number(e.target.value) })}>{DRUM_LEVELS.map(([v, l]) => <option key={String(v)} value={String(v)}>{l}</option>)}</select></label>
              <div className="bd-sec-checks">
                <label><input type="checkbox" checked={s.bass !== false} onChange={(e) => setSection(i, { bass: e.target.checked })} /> Bass</label>
                <label><input type="checkbox" checked={s.comp !== false} onChange={(e) => setSection(i, { comp: e.target.checked })} /> Hợp âm</label>
              </div>
              <div className="bd-sec-tools">
                <button type="button" aria-label="Đưa đoạn lên" disabled={i === 0} onClick={() => { const a = [...st.sections]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set({ sections: a }); }}>↑</button>
                <button type="button" aria-label="Đưa đoạn xuống" disabled={i === st.sections.length - 1} onClick={() => { const a = [...st.sections]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; set({ sections: a }); }}>↓</button>
                <button type="button" aria-label="Xóa đoạn" onClick={() => set({ sections: st.sections.filter((_, j) => j !== i), startIdx: 0 })}>✕</button>
              </div>
            </div>
          ))}
          <div className="bd-row">
            <select value={addType} onChange={(e) => setAddType(e.target.value as SectionType)} aria-label="Loại đoạn">{SEC_TYPES.map((k) => <option key={k} value={k}>{SECTIONS[k].label}</option>)}</select>
            <button type="button" className="bd-mini" onClick={() => set({ sections: [...st.sections, { type: addType, bars: 4, src: "prog", from: 1, prog: "", drums: null, bass: true, comp: true }] })}>＋ Thêm đoạn</button>
          </div>
          <label className="bd-wide">Vòng hợp âm mặc định (mỗi từ là 1 ô; “G.D” là 2 hợp âm trong 1 ô)
            <input type="text" value={st.prog} placeholder={defaultProgression(S)} onChange={(e) => set({ prog: e.target.value })} />
          </label>
          {progBad.length > 0 && <p className="err">Không hiểu: {progBad.join(", ")}</p>}
          <label className="bd-field"><input type="checkbox" checked={st.ending} onChange={(e) => set({ ending: e.target.checked })} /> Kết bài: nhấn hợp âm cuối + crash</label>
        </div>
      )}

      {tab === "style" && (
        <div className="bd-pane" role="tabpanel">
          <label className="bd-field">Phong cách trống / bass <select value={st.style} onChange={(e) => set({ style: e.target.value as BandStyle })}>{STYLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="bd-field">Đệm hợp âm <select value={st.comp} onChange={(e) => set({ comp: e.target.value as CompMode })}>{COMPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <p className="muted small">Mức trống từng đoạn (Không / Nhẹ / Vừa / Mạnh) và bật, tắt bass, hợp âm chỉnh ở tab Cấu trúc. Trống tự thêm fill cuối mỗi đoạn và crash đầu điệp khúc. Đổi phong cách có hiệu lực ở lần phát kế tiếp.</p>
        </div>
      )}

      {tab === "align" && p.staff && (
        <div className="bd-pane" role="tabpanel">
          {!hasFiles ? <p className="muted">Bài này chưa có file Beat / Vocal. Gắn file trong trang soạn bài rồi quay lại đây.</p> : (
            <>
              <div className="bd-row">
                <label className="bd-field">Track <select value={track} onChange={(e) => setTrack(e.target.value as "beat" | "vocal")}>{p.beatUrl && <option value="beat">Beat</option>}{p.vocalUrl && <option value="vocal">Vocal</option>}</select></label>
                <label className="bd-field">Tempo gốc của file <input type="number" min={30} max={300} step={0.1} value={fBpm} onChange={(e) => setFileBpm(clamp(Number(e.target.value) || baseBpm, 30, 300))} /> BPM</label>
              </div>
              <div className="bd-row">
                <label className="bd-field">Điểm ô 1 trong file <input type="number" step={0.001} value={trackOff(track)} onChange={(e) => Number.isFinite(Number(e.target.value)) && setOff(Number(e.target.value))} /> giây</label>
                {[-250, -50, -10, 10, 50, 250].map((n) => <button key={n} type="button" className="bd-mini" onClick={() => setOff(trackOff(track) + n / 1000)}>{n > 0 ? "+" : ""}{n} ms</button>)}
              </div>
              <label className="bd-field"><input type="checkbox" checked={vocalLink} onChange={(e) => setVocalLink(e.target.checked)} /> Vocal dùng chung độ lệch với Beat</label>
              <div className="bd-row">
                <label className="bd-field">Zoom <select value={view.span} onChange={(e) => setView({ ...view, span: Number(e.target.value) })}>{[[10, "10 giây"], [20, "20 giây"], [40, "40 giây"], [9999, "Cả file"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                <input className="bd-grow" type="range" min={0} max={100} step={0.1} aria-label="Kéo vùng xem"
                  value={alignBuf ? (view.start / Math.max(0.001, alignBuf.duration - Math.min(view.span, alignBuf.duration))) * 100 : 0}
                  onChange={(e) => alignBuf && setView({ ...view, start: (Number(e.target.value) / 100) * Math.max(0, alignBuf.duration - Math.min(view.span, alignBuf.duration)) })} />
              </div>
              <canvas ref={canvasRef} className="bd-wave" onClick={(e) => {
                if (!alignBuf) return;
                const r = e.currentTarget.getBoundingClientRect(), span = Math.min(view.span, alignBuf.duration), v0 = clamp(view.start, 0, Math.max(0, alignBuf.duration - span));
                setMarker(v0 + ((e.clientX - r.left) / r.width) * span);
              }} />
              <p className="muted small">Vạch xanh là đầu mỗi ô nhịp theo MusicXML (có đánh số). Chạm vào sóng để đặt vạch đỏ tại điểm phách 1 bạn nghe thấy.</p>
              <div className="bd-row">
                <button type="button" className="bd-mini" onClick={() => { const b = files.current[track].buf; if (b) { const m = detectOnset(b.getChannelData(0), b.sampleRate); setMarker(m); setView((v) => ({ ...v, start: Math.max(0, m - 2) })); } }}>Tự dò điểm bắt đầu</button>
                <label className="bd-field">Đặt ô <input type="number" min={minNo} max={maxNo} value={numOf(markBar)} onChange={(e) => e.target.value !== "" && setMarkBar(barOf(Number(e.target.value)))} /> tại vạch đỏ</label>
                <button type="button" className="bd-mini" onClick={() => {
                  if (marker == null) return setAlignMsg("Chưa có vạch đỏ: chạm vào sóng hoặc bấm “Tự dò”.");
                  setOff(marker - (S.measures[markBar - 1].qStart * 60) / fBpm);
                  setAlignMsg("");
                }}>Áp dụng</button>
              </div>
              <div className="bd-row">
                <label className="bd-field">Nghe thử từ ô <input type="number" min={minNo} max={maxNo} value={numOf(pvFrom)} onChange={(e) => e.target.value !== "" && setPvFrom(barOf(Number(e.target.value)))} /> thêm 4 ô (có click)</label>
                <button type="button" className="bd-mini primary" onClick={() => void play({ from: pvFrom, n: 4 })}>▶ Nghe thử</button>
              </div>
              <div className="bd-row">
                <button type="button" className="bd-mini primary" onClick={() => void saveOffsets()}>💾 Lưu độ lệch cho bài học</button>
                <span className="muted small" aria-live="polite">{saveMsg || "Độ lệch đã lưu được trình phát bản nhạc và Band Studio dùng chung."}</span>
              </div>
              <p className="muted small">Lưu ý: beat/vocal có sẵn chỉ chạy đúng tempo gốc. Muốn đổi tempo hoặc tông, dùng chế độ Tự tạo backing.</p>
              {alignMsg && <p className="err">{alignMsg}</p>}
            </>
          )}
        </div>
      )}

      {tab === "parts" && (
        <div className="bd-pane" role="tabpanel">
          {S.parts.length ? (
            <>
              <p className="muted small">Bật bè để nghe mẫu bằng âm thanh tổng hợp. Tập kèn hay hòa tấu: tắt bè của bạn, giữ các bè còn lại.</p>
              {S.parts.map((part) => (
                <label key={part.id} className="bd-field">
                  <input type="checkbox" checked={!!st.partsOn[part.id]} onChange={(e) => set({ partsOn: { ...st.partsOn, [part.id]: e.target.checked } })} /> {part.name} <small className="muted">({part.count} nốt)</small>
                </label>
              ))}
            </>
          ) : <p className="muted">Bản nhạc không có bè nào để phát.</p>}
        </div>
      )}

      {tab === "out" && (
        <div className="bd-pane" role="tabpanel">
          <p className="muted small">Xuất backing track (trống, bass, hợp âm theo cấu trúc hiện tại) thành file WAV để dùng ngoài ứng dụng.</p>
          {p.beatUrl && <label className="bd-field"><input type="checkbox" checked={exp.beat} onChange={(e) => setExp({ ...exp, beat: e.target.checked })} /> Kèm Beat (file)</label>}
          {p.vocalUrl && <label className="bd-field"><input type="checkbox" checked={exp.vocal} onChange={(e) => setExp({ ...exp, vocal: e.target.checked })} /> Kèm Vocal (file)</label>}
          {S.parts.length > 0 && <label className="bd-field"><input type="checkbox" checked={exp.parts} onChange={(e) => setExp({ ...exp, parts: e.target.checked })} /> Kèm các bè tổng phổ đang bật</label>}
          <div className="bd-row">
            <button type="button" className="bd-mini primary" onClick={() => void exportWav()}>⬇ Xuất WAV</button>
            <span className="muted small" aria-live="polite">{expMsg}</span>
            {expLink && <a href={expLink.url} download={expLink.name}>Tải {expLink.name}</a>}
          </div>
        </div>
      )}
    </div>
  );
}
