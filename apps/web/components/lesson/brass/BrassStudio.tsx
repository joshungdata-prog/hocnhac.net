"use client";
/**
 * Học Kèn & Hòa tấu (viết lại từ module brass của web cũ): bản tổng phổ nhiều bè, mỗi bè một tiếng kèn,
 * chọn bè để học (phân phổ), hình nhạc cụ chỉ thế bấm theo nốt đang phát, mixer từng bè, beat nền, đếm vào,
 * lặp A–B, và chế độ Luyện kèn: thổi từng nốt vào micro, đúng cao độ ±10 cent thì qua nốt.
 */
import type { StageFx, StageTheme } from "@/lib/stage-themes";
import StageFxLayer from "../StageFx";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  beatTicks, BrassGate, brassFingering, brassParts, brassPitch, brassSteps, buildTimeline, CountVoice, demoBrassXml, drumHits, drumTimeline,
  altoKeys, altoReadsTrumpet, extractMxl, isZip, parseMusicXml, PPQ, readNoteOf, sameKeys, Transport, trumpetSounding, WOODWIND_KEYS, type AltoReading, type SaxKey, type BrassPartConfig, type ReadNote, type BrassPartInfo, type BrassStep, type Note, type Score, type Timeline,
} from "@hocnhac/music-engine";
import TimelineView, { type TimelineSource } from "@/components/player/TimelineView";
import BrassInstrument, { fingeringText } from "./BrassInstrument";
import AltoSax, { saxKeyText } from "./AltoSax";
import StudioControls, { StudioButton, StudioCheck } from "../StudioControls";
import Icon from "../Icon";
import { VoiceReader } from "./reader";
import { BrassSampler, ensemblePlayers } from "./sampler";

export interface BrassConfig {
  xml?: string;
  beat?: string;
  bpm?: number | string;
  beat_offset?: number | string;
  /** Cấu hình riêng từng bè theo id bè trong MusicXML (giáo viên đặt). */
  parts?: Record<string, BrassPartConfig>;
  intro?: string;
}

interface Engine {
  score: Score;
  tl: Timeline;
  /** Trục phát gồm nốt kèn (âm thực) và nốt bộ gõ (số GM). */
  playTl: Timeline;
  parts: BrassPartInfo[];
  steps: BrassStep[][];
  byId: Map<number, Note>;
  /** Độ dài vang (tick, đã nối dây) của từng nốt trên trục phát. */
  durations: Map<number, number>;
  ctx: AudioContext | null;
  sampler: BrassSampler | null;
  reader: VoiceReader | null;
  voice: CountVoice | null;
  metroBus: GainNode | null;
  transport: Transport | null;
}

interface Mic {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
  sink: GainNode;
  timer: ReturnType<typeof setTimeout> | null;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const SOL: Record<string, string> = { C: "Đô", D: "Rê", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
const STEP_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const PRESET_ICON: Record<string, string> = { trumpet: "🎺", trombone: "🎺", tuba: "📯", french_horn: "📯", alto_sax: "🎷", tenor_sax: "🎷", clarinet: "🎶", flute: "🪈", percussion: "🥁" };
const NAMES_FLAT = ["Đô", "Rê♭", "Rê", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si"];

/** Tên nốt viết theo đúng cách ghi trên bản nhạc (Si♭ chứ không La♯). */
function writtenLabel(n: Note | undefined): string {
  if (!n || n.midi === null) return "—";
  if (n.step && n.octave !== null) {
    const alter = n.midi - (STEP_PC[n.step] + 12 * (n.octave + 1));
    return `${SOL[n.step]}${alter > 0 ? "♯".repeat(alter) : alter < 0 ? "♭".repeat(-alter) : ""}${n.octave}`;
  }
  return `${NAMES_FLAT[(n.midi + 120) % 12]}${Math.floor(n.midi / 12) - 1}`;
}
const soundLabel = (midi: number) => `${NAMES_FLAT[(midi + 120) % 12]}${Math.floor(midi / 12) - 1}`;

/** Alto E♭ đọc bè Trumpet B♭: thế bấm Alto của nốt viết Trumpet (+7), giáo viên có thể cho dời quãng tám khi vượt tầm. */
const altoOf = (p: BrassPartInfo | undefined, s: BrassStep): AltoReading => altoReadsTrumpet(s.written, !!p?.config.alto_octave);
/** Cao độ phát và chấm micro khi Alto đọc bè Trumpet: âm vang Trumpet (nốt viết − 2), cộng quãng tám đã dời nếu được cho phép. */
const altoPitch = (p: BrassPartInfo | undefined, s: BrassStep) => trumpetSounding(s.written) + 12 * altoOf(p, s).octave;
const isSax = (p: BrassPartInfo) => (p.profile.prefix ?? "").includes("saxophone");

/** Bước luyện tại hoặc ngay trước tick (−1 nếu chưa tới nốt đầu). */
function stepAt(steps: BrassStep[], tick: number): number {
  let lo = 0, hi = steps.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (steps[mid].playTick <= tick + 1) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

export default function BrassStudio({ config, lessonTempo, stage = "none", stageFx = [] }: { config: BrassConfig; lessonTempo?: number; stage?: StageTheme; stageFx?: StageFx[] }) {
  const eng = useRef<Engine | null>(null);
  const mic = useRef<Mic | null>(null);
  const gate = useRef(new BrassGate(10, 0.18));
  const beatRef = useRef<HTMLAudioElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("Đang tải bản tổng phổ…");
  const [ready, setReady] = useState(false);
  const [parts, setParts] = useState<BrassPartInfo[]>([]);
  /** Bè đang học (−1 = tổng phổ). */
  const [selected, setSelected] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [baseBpm, setBaseBpm] = useState(90);
  const [scoreBpm, setScoreBpm] = useState(90);
  const [bpm, setBpm] = useState(90);
  const [metro, setMetro] = useState(false);
  const [countIn, setCountIn] = useState(true);
  const [beatOn, setBeatOn] = useState(!!config.beat);
  const [beatOk, setBeatOk] = useState(!!config.beat);
  const [muted, setMuted] = useState<Set<number>>(new Set());
  const [partVol, setPartVol] = useState<number[]>([]);
  /** Số người thổi từng bè (độ dày tiếng); mặc định theo giáo viên đặt trong Soạn bài. */
  const [players, setPlayers] = useState<number[]>([]);
  const [vol, setVol] = useState({ metro: 0.8, beat: 0.8, space: 0.6 });
  /** Thanh gạt chung độ dày dàn kèn (0 = mỗi bè một người, 10 = dàn đông nhất); null = theo giáo viên đặt. */
  const [ensemble, setEnsemble] = useState<number | null>(null);
  const [showMixer, setShowMixer] = useState(false);
  const [loop, setLoop] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const [bar, setBar] = useState(1);
  const [cur, setCur] = useState(-1);
  /** Nốt hiện tại đã hết mà nốt sau chưa tới (đang nghỉ). */
  const [gap, setGap] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [calm, setCalm] = useState(false);
  // Luyện kèn.
  const [practice, setPractice] = useState(false);
  /** Đọc nhạc: bè kèn hát tên nốt bằng giọng xướng âm. */
  const [reading, setReading] = useState<"off" | "loading" | "on">("off");
  const [target, setTarget] = useState(-1);
  const [tuner, setTuner] = useState<{ cents: number | null; hz: number | null; state: "idle" | "listen" | "good" | "bad" | "release" }>({ cents: null, hz: null, state: "idle" });
  const [score, setScore] = useState({ ok: 0, wrong: 0 });
  const [flowers, setFlowers] = useState(0);
  // Alto E♭ đọc bè Trumpet B♭: phím học viên bấm trên hình, gợi ý, phím sai khi kiểm tra.
  const [alto, setAlto] = useState(false);
  /** Đang học một bè mà vẫn xem tổng phổ trên timeline. */
  const [showAll, setShowAll] = useState(false);
  const altoRef = useRef(false);
  const [pressed, setPressed] = useState<Set<SaxKey>>(new Set());
  const [hint, setHint] = useState(true);
  const [wrongKeys, setWrongKeys] = useState<{ extra: Set<SaxKey>; missing: Set<SaxKey> } | null>(null);
  const opt = useRef({ muted, metro, practice });
  opt.current = { muted, metro, practice };

  useEffect(() => setCalm(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false), []);

  // 1. Tải tổng phổ qua route có kiểm quyền; không có thì dùng bài mẫu hai bè.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let source = demoBrassXml();
      let demo = true;
      if (config.xml) {
        try {
          const res = await fetch(config.xml);
          if (!res.ok) throw new Error(res.status === 403 ? "Bạn chưa có quyền mở bản nhạc này." : `Không tải được bản nhạc (mã ${res.status}).`);
          const bytes = new Uint8Array(await res.arrayBuffer());
          source = isZip(bytes) ? extractMxl(bytes) : new TextDecoder().decode(bytes);
          demo = false;
        } catch (e) {
          if (!cancelled) setNote(`${e instanceof Error ? e.message : "Lỗi tải bản nhạc."} Đang dùng bài mẫu.`);
        }
      }
      try {
        const sc = parseMusicXml(source);
        const tl = buildTimeline(sc);
        const info = brassParts(sc, config.parts ?? {});
        const drums = drumTimeline(tl, drumHits(sc, tl)).notes;
        const playTl: Timeline = { ...tl, notes: [...tl.notes, ...drums].sort((a, b) => a.playTick - b.playTick || a.midi - b.midi) };
        if (!playTl.notes.length) throw new Error("Bản nhạc không có nốt để phát.");
        if (cancelled) return;
        eng.current = {
          score: sc, tl, playTl, parts: info, steps: info.map((p) => (p.pitched ? brassSteps(sc, tl, p.index) : [])),
          byId: new Map(sc.notes.map((n) => [n.id, n])), durations: new Map(tl.notes.map((n) => [n.noteId, n.durationTicks])), ctx: null, sampler: null, reader: null, voice: null, metroBus: null, transport: null,
        };
        const xmlBpm = Math.round(tl.tempo[0]?.bpm || 90);
        const start = clamp(Math.round((demo ? 0 : Number(config.bpm)) || xmlBpm || lessonTempo || 90), 30, 220);
        setScoreBpm(xmlBpm);
        setBaseBpm(start);
        setBpm(start);
        setParts(info);
        setPartVol(info.map(() => 0.85));
        setPlayers(info.map((p) => Math.max(1, Math.min(12, Number(p.config.players) || 1))));
        setTitle(sc.title || (demo ? "Bài mẫu kèn" : "Học kèn"));
        if (demo && !config.xml) setNote("Bài này chưa gắn tổng phổ riêng, đang dùng bài mẫu hai bè Trumpet và Trombone.");
        else if (!demo) setNote("");
        setFeedback("Chọn bè của bạn để xem thế bấm, rồi bấm Phát để nghe mẫu.");
        setReady(true);
      } catch (e) {
        if (!cancelled) setNote(e instanceof Error ? e.message : "Không đọc được bản nhạc.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [config.xml, config.bpm, config.parts, lessonTempo]);

  const rate = bpm / scoreBpm;
  /** Bè có hình nhạc cụ: bè đang chọn, hoặc bè kèn đầu tiên khi xem tổng phổ. */
  const focus = selected >= 0 ? selected : parts.find((p) => p.pitched && p.visible)?.index ?? -1;

  const ensureAudio = useCallback(async () => {
    const e = eng.current;
    if (!e) return null;
    if (!e.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      e.ctx = new Ctx({ latencyHint: "interactive" });
      e.sampler = new BrassSampler(e.ctx, e.parts.map((p) => p.preset));
      partVol.forEach((v, i) => e.sampler!.setPartVolume(i, v));
      players.forEach((n, i) => e.sampler!.setPlayers(i, n));
      e.sampler.setSpace(vol.space);
      e.metroBus = e.ctx.createGain();
      e.metroBus.gain.value = vol.metro;
      e.metroBus.connect(e.ctx.destination);
      e.voice = new CountVoice(e.ctx, "/audio/count-voice/");
      setFeedback("Đang tải tiếng kèn…");
      await Promise.all([e.sampler.preload(e.playTl.notes), e.voice.load().catch(() => undefined)]);
      setFeedback("");
    }
    await e.ctx.resume();
    return e;
  }, [partVol, players, vol.metro]);

  const countPlan = useCallback(() => {
    const e = eng.current;
    if (!e || !countIn) return null;
    const ts = e.score.measures.find((m) => !m.implicit)?.timeSignature ?? e.score.measures[0]?.timeSignature;
    return ts ? { beats: ts.beats, beatType: ts.beatType, unitTicks: Math.round((4 * PPQ) / ts.beatType), voice: e.voice } : null;
  }, [countIn]);

  const ensureTransport = useCallback(async () => {
    const e = await ensureAudio();
    if (!e || !e.ctx) return null;
    if (!e.transport) {
      const tracks = beatRef.current && config.beat ? [{ media: beatRef.current, lead: Number(config.beat_offset) || 0 }] : [];
      e.transport = new Transport(e.ctx, e.playTl, {
        instrument: e.sampler,
        beats: beatTicks(e.score, e.tl),
        metronome: opt.current.metro,
        clickOutput: e.metroBus ?? undefined,
        tracks,
        rate,
        countIn: countPlan(),
        muted: (n) => opt.current.muted.has(n.part),
        onEnded: () => setPlaying(false),
      });
    }
    return e.transport;
  }, [ensureAudio, config.beat, config.beat_offset, rate, countPlan]);

  useEffect(() => {
    const t = eng.current?.transport;
    t?.setMetronome(metro);
    t?.setCountIn(countPlan());
  }, [metro, countPlan]);
  useEffect(() => {
    eng.current?.transport?.setRate(rate);
  }, [rate]);
  useEffect(() => {
    const e = eng.current;
    partVol.forEach((v, i) => e?.sampler?.setPartVolume(i, v));
    players.forEach((n, i) => e?.sampler?.setPlayers(i, n));
    e?.sampler?.setSpace(vol.space);
    if (e?.metroBus && e.ctx) e.metroBus.gain.setTargetAtTime(vol.metro, e.ctx.currentTime, 0.02);
    if (beatRef.current) beatRef.current.volume = vol.beat;
  }, [vol, partVol, players]);
  useEffect(() => {
    if (beatRef.current) beatRef.current.muted = !beatOn;
  }, [beatOn]);
  useEffect(() => {
    const a = beatRef.current;
    if (!a) return;
    const bad = () => setBeatOk(false);
    if (a.error) bad();
    a.addEventListener("error", bad);
    return () => a.removeEventListener("error", bad);
  }, []);

  const occAt = useCallback((tick: number) => {
    const occ = eng.current?.tl.occurrences ?? [];
    let i = occ.findIndex((o) => tick < o.playTick + o.durationTicks);
    if (i < 0) i = occ.length - 1;
    return i;
  }, []);

  // ---------- Luyện kèn (micro) ----------
  const stopMic = useCallback(() => {
    const m = mic.current;
    if (!m) return;
    if (m.timer) clearTimeout(m.timer);
    m.stream.getTracks().forEach((t) => t.stop());
    try {
      m.source.disconnect();
      m.analyser.disconnect();
      m.sink.disconnect();
    } catch {
      /* đã ngắt */
    }
    mic.current = null;
  }, []);

  const goTarget = useCallback((i: number, reset = false) => {
    const e = eng.current;
    if (!e || focus < 0) return;
    const steps = e.steps[focus];
    setTarget(i);
    if (i < 0 || i >= steps.length) {
      gate.current.setTarget(null);
      return;
    }
    gate.current.setTarget(altoRef.current ? altoPitch(e.parts[focus], steps[i]) : steps[i].midi, reset);
    e.transport?.seek(steps[i].playTick);
    setCur(i);
    setPressed(new Set());
    setWrongKeys(null);
  }, [focus]);

  const targetRef = useRef(target);
  targetRef.current = target;

  /** Qua nốt kế (đúng cao độ hoặc đúng thế bấm; ok=false khi bỏ qua nốt). Trả false khi đã hết bài. */
  const advance = useCallback((ok: boolean) => {
    const e = eng.current;
    if (!e) return false;
    if (ok) {
      setScore((s) => ({ ...s, ok: s.ok + 1 }));
      setFlowers((f) => f + 1);
    }
    const steps = e.steps[focus] ?? [];
    const next = targetRef.current + 1;
    const end = loopEnd.current;
    if (next >= steps.length || (end !== null && steps[next].playTick >= end)) {
      setFeedback("🎉 Hoàn thành bài luyện! Bấm Luyện kèn lần nữa để luyện lại.");
      gate.current.setTarget(null);
      setTarget(-1);
      stopMic();
      setPractice(false);
      return false;
    }
    goTarget(next);
    return true;
  }, [focus, goTarget, stopMic]);

  const listen = useCallback(() => {
    const m = mic.current;
    const e = eng.current;
    if (!m || !e?.ctx) return;
    const buf = new Float32Array(m.analyser.fftSize);
    let lastBad = -Infinity, ignoreUntil = 0;
    const loopFn = () => {
      if (!mic.current) return;
      const now = e.ctx!.currentTime;
      if (now >= ignoreUntil) {
        m.analyser.getFloatTimeDomainData(buf);
        const p = brassPitch(buf, e.ctx!.sampleRate);
        const r = gate.current.sample(p?.hz ?? null, now);
        if (r.pass) {
          ignoreUntil = now + 0.12;
          setTuner({ cents: r.cents, hz: p?.hz ?? null, state: "good" });
          if (!advance(true)) return;
        } else if (p && r.cents !== null && Math.abs(r.cents) > 10 && !r.awaitRelease && now - lastBad > 0.65 && r.inTune === false) {
          lastBad = now;
          ignoreUntil = now + 0.14;
          setScore((s) => ({ ...s, wrong: s.wrong + 1 }));
          setTuner({ cents: r.cents, hz: p.hz, state: "bad" });
        } else {
          setTuner({ cents: r.cents, hz: p?.hz ?? null, state: r.awaitRelease ? "release" : p ? (r.inTune ? "good" : "listen") : "idle" });
        }
      }
      m.timer = setTimeout(loopFn, 40);
    };
    loopFn();
  }, [focus, stopMic, advance]);

  const loopEnd = useRef<number | null>(null);
  loopEnd.current = loop.b;

  const togglePractice = useCallback(async () => {
    if (practice) {
      stopMic();
      setPractice(false);
      setTarget(-1);
      gate.current.setTarget(null);
      setFeedback("Đã tắt Luyện kèn.");
      return;
    }
    const e = await ensureTransport();
    const ee = eng.current;
    if (!e || !ee?.ctx) return;
    const part = selected >= 0 ? selected : focus;
    if (part < 0 || !ee.parts[part]?.pitched) {
      setFeedback("Chọn một bè kèn có cao độ để luyện.");
      return;
    }
    if (selected < 0) setSelected(part);
    e.pause();
    setPlaying(false);
    const keysOnly = (why: string) => {
      setFeedback(`${why} Vẫn luyện được bằng cách bấm phím trên hình Alto.`);
      return altoRef.current;
    };
    let micOk = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      if (!keysOnly("Trình duyệt chưa hỗ trợ micro.")) {
        setFeedback("Trình duyệt chưa hỗ trợ micro. Hãy mở trang bằng HTTPS trên Chrome hoặc Safari mới.");
        return;
      }
      micOk = false;
    }
    if (micOk) setFeedback("Đang mở micro…");
    if (micOk) try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
      const source = ee.ctx.createMediaStreamSource(stream);
      const analyser = ee.ctx.createAnalyser();
      analyser.fftSize = 8192;
      analyser.smoothingTimeConstant = 0;
      const sink = ee.ctx.createGain();
      sink.gain.value = 0;
      source.connect(analyser);
      analyser.connect(sink);
      sink.connect(ee.ctx.destination);
      mic.current = { stream, source, analyser, sink, timer: null };
    } catch (err) {
      const name = (err as { name?: string })?.name;
      micOk = false;
      if (!keysOnly("Chưa mở được micro.")) setFeedback(
        name === "NotAllowedError" ? "Chưa được cấp quyền micro. Cho phép Micro trong cài đặt trình duyệt rồi bấm Luyện kèn lại."
          : name === "NotFoundError" ? "Không tìm thấy micro trên thiết bị."
            : name === "NotReadableError" ? "Micro đang bận. Đóng ứng dụng khác đang dùng micro rồi thử lại."
              : "Chưa mở được micro. Kiểm tra quyền Micro rồi thử lại.",
      );
      if (!altoRef.current) return;
    }
    const steps = ee.steps[part];
    const from = loop.a ?? e.currentTick();
    let i = steps.findIndex((s) => s.playTick >= from - 1);
    if (i < 0 || e.currentTick() >= ee.tl.durationTicks - 1) i = 0;
    setScore({ ok: 0, wrong: 0 });
    setPractice(true);
    if (micOk) setFeedback(altoRef.current
      ? "🎷 Bấm thế Alto trên hình hoặc thổi nốt đang sáng vào micro. Đúng thế bấm hoặc đúng cao độ thì qua nốt kế."
      : "🎺 Thổi nốt đang sáng. Đúng cao độ (±10 cent) và giữ hơi ổn định thì qua nốt kế.");
    goTarget(i, true);
    if (micOk) listen();
  }, [practice, stopMic, ensureTransport, selected, focus, loop.a, goTarget, listen]);

  // Alto: bấm đủ và đúng thế bấm thì tự qua nốt.
  const autoKeys = useRef<() => void>(() => undefined);
  useEffect(() => { autoKeys.current(); }, [pressed]);

  // Bật/tắt chế độ Alto khi đang luyện: đặt lại cao độ chấm micro của nốt đang chờ.
  useEffect(() => {
    if (opt.current.practice && targetRef.current >= 0) goTarget(targetRef.current);
  }, [alto, goTarget]);

  // Đổi bè khi đang luyện: dừng luyện.
  useEffect(() => {
    if (!opt.current.practice) return;
    stopMic();
    setPractice(false);
    setTarget(-1);
    gate.current.setTarget(null);
  }, [selected, stopMic]);

  const toggleReading = useCallback(async () => {
    if (reading === "loading") return;
    const ee = await ensureAudio();
    if (!ee?.sampler || !ee.ctx) return;
    const t = ee.transport;
    const resume = t?.state === "playing";
    if (resume) t!.pause();
    if (reading === "on") {
      ee.sampler.reading = null;
      setReading("off");
      setFeedback("Đã tắt Đọc nhạc, bè kèn phát lại tiếng kèn.");
      if (resume) t!.play();
      return;
    }
    const pitched = new Set(ee.parts.filter((p) => p.pitched && p.visible).map((p) => p.index));
    if (!pitched.size) {
      setFeedback("Bản nhạc không có bè cao độ để đọc nhạc.");
      return;
    }
    setReading("loading");
    setFeedback("Đang tải giọng xướng âm tiếng Việt…");
    try {
      const notes = new Map<number, ReadNote>();
      for (const n of ee.tl.notes) {
        if (!pitched.has(n.part) || notes.has(n.noteId)) continue;
        const src = ee.byId.get(n.noteId);
        if (src && src.midi !== null && !src.unpitched) notes.set(n.noteId, readNoteOf(src, n.midi));
      }
      if (!ee.reader) ee.reader = new VoiceReader(ee.ctx, (part) => ee.sampler!.busOf(part));
      await ee.reader.prepare([...notes.values()]);
      ee.sampler.reading = { reader: ee.reader, notes, voices: () => [...pitched].filter((i) => !opt.current.muted.has(i)).length };
      setReading("on");
      setFeedback("🗣 Đọc nhạc: bè kèn hát tên nốt Đô Rê Mi theo bản nhạc.");
      if (resume) t!.play();
    } catch (err) {
      ee.sampler.reading = null;
      setReading("off");
      setFeedback(err instanceof Error ? err.message : "Chưa tải được giọng đọc nhạc.");
    }
  }, [reading, ensureAudio]);

  // ---------- Phát ----------
  const togglePlay = useCallback(async () => {
    if (opt.current.practice) {
      stopMic();
      setPractice(false);
      setTarget(-1);
    }
    const t = await ensureTransport();
    if (!t) return;
    if (t.state === "playing") {
      t.pause();
      setPlaying(false);
    } else {
      t.play();
      setPlaying(true);
      setFeedback("");
    }
  }, [ensureTransport, stopMic]);

  const restart = useCallback(async () => {
    const t = await ensureTransport();
    if (!t) return;
    const start = loop.a ?? 0;
    if (t.state === "playing") t.play(start);
    else t.seek(start);
    if (opt.current.practice) {
      const steps = eng.current?.steps[focus] ?? [];
      goTarget(Math.max(0, steps.findIndex((s) => s.playTick >= start)), true);
    }
  }, [ensureTransport, loop.a, focus, goTarget]);

  const stepBar = useCallback(async (dir: -1 | 1) => {
    const t = await ensureTransport();
    const e = eng.current;
    if (!t || !e) return;
    const i = occAt(t.currentTick());
    const occ = e.tl.occurrences[clamp(i + dir, 0, e.tl.occurrences.length - 1)];
    t.seek(occ.playTick);
    if (opt.current.practice) {
      const steps = e.steps[focus] ?? [];
      const k = steps.findIndex((s) => s.playTick >= occ.playTick);
      if (k >= 0) goTarget(k, true);
    }
  }, [ensureTransport, occAt, focus, goTarget]);

  const setPoint = useCallback(async (which: "a" | "b") => {
    const t = await ensureTransport();
    const e = eng.current;
    if (!t || !e) return;
    if ((which === "a" && loop.a !== null) || (which === "b" && loop.b !== null)) {
      setLoop({ a: null, b: null });
      t.setLoop(null);
      setFeedback("Đã bỏ lặp A–B.");
      return;
    }
    const occ = e.tl.occurrences[occAt(t.currentTick())];
    const next = which === "a" ? { a: occ.playTick, b: loop.b } : { a: loop.a, b: occ.playTick + occ.durationTicks };
    if (next.a !== null && next.b !== null && next.b <= next.a) {
      setFeedback("Điểm B phải sau điểm A, hãy chọn lại.");
      return;
    }
    setLoop(next);
    if (next.a !== null && next.b !== null) {
      t.setLoop({ start: next.a, end: next.b });
      setFeedback("Đang lặp A–B.");
    } else setFeedback(`Đã đặt điểm ${which.toUpperCase()} ở ô ${occAt(t.currentTick()) + 1}.`);
  }, [ensureTransport, loop, occAt]);

  const onSeek = useCallback(async (tick: number) => {
    const t = await ensureTransport();
    t?.seek(tick);
    if (opt.current.practice) {
      const steps = eng.current?.steps[focus] ?? [];
      const k = steps.findIndex((s) => s.playTick >= tick - 1);
      if (k >= 0) goTarget(k, true);
    }
  }, [ensureTransport, focus, goTarget]);

  /** Nghe nốt mẫu của nốt đang học. */
  const hearTarget = useCallback(async () => {
    const e = await ensureAudio();
    if (!e?.sampler || focus < 0) return;
    const steps = e.steps[focus];
    const i = practice ? target : cur;
    const s = steps[Math.max(0, i)];
    if (s) e.sampler.preview(focus, altoRef.current ? altoPitch(e.parts[focus], s) : s.midi);
  }, [ensureAudio, focus, practice, target, cur]);

  // Khung hình: ô nhịp, nốt hiện tại của bè đang học (để chỉ thế bấm).
  useEffect(() => {
    let raf = 0;
    let lastBar = -1, lastCur = -2, lastGap = false;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const e = eng.current;
      if (!e) return;
      const tick = e.transport?.currentTick() ?? 0;
      const b = occAt(tick);
      if (b !== lastBar) {
        lastBar = b;
        setBar(b + 1);
      }
      if (!opt.current.practice && focus >= 0) {
        const st = e.steps[focus] ?? [];
        const i = stepAt(st, tick);
        if (i !== lastCur) {
          lastCur = i;
          setCur(i);
        }
        const s = st[i];
        const len = s ? e.durations.get(s.noteId) ?? 0 : 0;
        const g = !!s && tick > s.playTick + len + PPQ / 8;
        if (g !== lastGap) {
          lastGap = g;
          setGap(g);
        }
      } else lastCur = -2;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [occAt, focus]);

  useEffect(() => () => {
    stopMic();
    const e = eng.current;
    e?.transport?.dispose();
    e?.sampler?.stopAll();
    void e?.ctx?.close().catch(() => undefined);
  }, [stopMic]);

  // Bản nhạc chạy: tổng phổ (các bè được hiện) hoặc chỉ bè đang học.
  const viewCache = useRef<{ key: string; score: Score; tl: Timeline } | null>(null);
  const source = useCallback((): TimelineSource | null => {
    const e = eng.current;
    if (!e) return null;
    const show = new Set(parts.filter((p) => p.visible && (selected < 0 || showAll || p.index === selected)).map((p) => p.index));
    const key = [...show].join(",");
    if (viewCache.current?.key !== key) {
      viewCache.current = {
        key,
        score: { ...e.score, notes: e.score.notes.filter((n) => show.has(n.part)) },
        tl: { ...e.tl, notes: e.tl.notes.filter((n) => show.has(n.part)) },
      };
    }
    const v = viewCache.current;
    return { score: v.score, tl: v.tl, tick: () => e.transport?.currentTick() ?? 0 };
  }, [parts, selected, showAll]);

  const fullscreen = () => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  // Nốt và thế bấm đang chỉ.
  const e = eng.current;
  const info = focus >= 0 && parts[focus]?.pitched ? parts[focus] : null;
  const steps = e && focus >= 0 ? e.steps[focus] ?? [] : [];
  const idx = practice ? target : cur;
  const step = idx >= 0 ? steps[idx] : undefined;
  const nextStep = idx + 1 < steps.length ? steps[idx + 1] : undefined;
  const resting = !step || (!practice && gap);
  const fingOf = (s: BrassStep | undefined) => {
    if (!info || !s) return { midi: null as number | null, value: "" };
    const f = brassFingering(info, s.written);
    const chart = info.profile.kind === "chart" && f.midi !== null ? WOODWIND_KEYS[info.profile.prefix ?? ""]?.[f.midi] ?? "" : "";
    return { midi: f.midi, value: f.value || chart };
  };
  const fing = fingOf(step);
  const value = fing.value;
  const canAlto = info?.profile.id === "trumpet_bb";
  const altoOn = alto && canAlto;
  altoRef.current = altoOn;
  const altoNow = altoOn && step ? altoOf(info!, step) : null;
  const altoNext = altoOn && nextStep ? altoOf(info!, nextStep) : null;
  const altoOut = altoOn && e ? steps.filter((s) => altoOf(info!, s).outOfRange) : [];
  const altoOutBars = [...new Set(altoOut.map((s) => occAt(s.playTick) + 1))];
  const altoName = (r: AltoReading) => soundLabel(r.written);
  const saxText = (s: BrassStep | undefined) => (info && s ? saxKeyText(altoKeys(fingOf(s).midi)) : "—");
  const bars = e?.tl.occurrences.length ?? 0;
  const centsShown = tuner.cents === null ? null : clamp(tuner.cents, -50, 50);

  const altoKeysNow = altoNow?.keys ?? null;
  autoKeys.current = () => {
    if (practice && altoKeysNow && pressed.size > 0 && sameKeys([...pressed], altoKeysNow)) {
      setFeedback("✓ Đúng thế bấm Alto.");
      advance(true);
    }
  };
  const toggleKey = (k: SaxKey) => {
    setWrongKeys(null);
    setPressed((prev) => {
      const n = new Set(prev);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  };
  /** Kiểm tra thế bấm học viên bấm trên hình Alto với thế bấm đã quy đổi (cả khi thế bấm là mở hết phím). */
  const checkKeys = () => {
    if (!altoKeysNow) return;
    if (sameKeys([...pressed], altoKeysNow)) {
      setFeedback("✓ Đúng thế bấm Alto.");
      advance(true);
      return;
    }
    setScore((x) => ({ ...x, wrong: x.wrong + 1 }));
    setWrongKeys({ extra: new Set([...pressed].filter((k) => !altoKeysNow.includes(k))), missing: new Set(altoKeysNow.filter((k) => !pressed.has(k))) });
    setFeedback("Chưa đúng thế bấm: phím đỏ là bấm thừa, vòng đỏ là phím còn thiếu.");
  };

  return (
    <div className="brass-studio" ref={rootRef}>
      <div className="dr-head">
        <h3>🎺 {title || "Học kèn & Hòa tấu"}</h3>
        <span className="muted small">{ready ? `${parts.length} bè · ${bars} ô nhịp` : note}</span>
      </div>
      {note && ready && <p className="sf-note muted">{note}</p>}

      {ready && (
        <div className="br-parts" role="radiogroup" aria-label="Chọn bè để học">
          <button type="button" role="radio" aria-checked={selected < 0} className={selected < 0 ? "on" : ""} onClick={() => setSelected(-1)}>🎼 Tổng phổ</button>
          {parts.filter((p) => p.visible).map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={selected === p.index} className={selected === p.index ? "on" : ""} onClick={() => setSelected(p.index)}>
              {PRESET_ICON[p.preset] ?? "🎵"} {p.name}
            </button>
          ))}
        </div>
      )}

      <StudioControls
        ready={ready}
        playing={playing}
        onPlay={togglePlay}
        onRestart={restart}
        onPrev={() => stepBar(-1)}
        onNext={() => stepBar(1)}
        loop={{ a: loop.a !== null, b: loop.b !== null, onA: () => setPoint("a"), onB: () => setPoint("b") }}
        tools={<>
          <StudioButton icon="speech" label={reading === "loading" ? "Đang tải…" : "Đọc nhạc"} on={reading === "on"} busy={reading === "loading"}
            onClick={toggleReading} disabled={!ready || practice || reading === "loading" || !parts.some((p) => p.pitched)} />
          <StudioButton icon="mic" label={practice ? "Đang luyện" : "Luyện kèn"} on={practice} onClick={togglePractice} disabled={!ready || !parts.some((p) => p.pitched)} />
        </>}
        onFullscreen={fullscreen}
        tempo={{ value: bpm, min: 30, max: 220, base: baseBpm, onChange: setBpm }}
        metronome={{ on: metro, set: setMetro }}
        countIn={{ on: countIn, set: setCountIn, label: "Đếm vào 2 ô" }}
        beat={beatOk ? { on: beatOn, set: setBeatOn } : null}
        options={selected >= 0 ? (<>
          <StudioCheck label="Tắt bè của tôi (tự thổi)" on={muted.has(selected)} set={(v) => setMuted((m) => {
            const n = new Set(m);
            if (v) n.add(selected);
            else n.delete(selected);
            return n;
          })} />
          {canAlto && <StudioCheck label="🎷 Thổi bằng Alto E♭" on={alto} set={setAlto} />}
        </>) : null}
        mixer={{ open: showMixer, toggle: () => setShowMixer((v) => !v) }}
      />
      {showMixer && (
        <div className="dr-mixer br-mixer">
          <div className="br-master">
          <div className="br-master-row">
            <span>🎺 Độ dày dàn kèn</span>
            <input type="range" min={0} max={10} step={1} value={ensemble ?? Math.round(Math.max(0, ...players.map((n) => n - 1)) / 1.1)}
              aria-label="Độ dày dàn kèn: tăng số người thổi mọi bè cho tương xứng"
              onChange={(ev) => {
                const lv = Number(ev.target.value);
                setEnsemble(lv);
                setPlayers(parts.map((p) => ensemblePlayers(p.preset, lv)));
              }} />
            <b>{ensemble === 0 ? "Solo" : `${players.reduce((a, n, i) => a + (parts[i]?.pitched ? n : 0), 0)} người`}</b>
          </div>
          <div className="br-master-row">
            <span>🏛️ Không gian</span>
            <input type="range" min={0} max={1} step={0.05} value={vol.space} aria-label="Không gian (vang hội trường)" onChange={(ev) => setVol((v) => ({ ...v, space: Number(ev.target.value) }))} />
            <b>{Math.round(vol.space * 100)}%</b>
          </div>
          </div>
          {parts.map((p) => (
            <label key={p.id}>
              <input type="checkbox" checked={!muted.has(p.index)} aria-label={`Bật bè ${p.name}`} onChange={(ev) => setMuted((m) => {
                const n = new Set(m);
                if (ev.target.checked) n.delete(p.index);
                else n.add(p.index);
                return n;
              })} />
              <span>{p.name}</span>
              <input type="range" min={0} max={1} step={0.05} value={partVol[p.index] ?? 0.85} onChange={(ev) => setPartVol((v) => v.map((x, i) => (i === p.index ? Number(ev.target.value) : x)))} />
              <b>{Math.round((partVol[p.index] ?? 0.85) * 100)}%</b>
              {p.pitched && (
                <select className="br-players" value={players[p.index] ?? 1} aria-label={`Số người thổi bè ${p.name}`} title="Số người thổi (độ dày tiếng)"
                  onChange={(ev) => setPlayers((v) => v.map((x, i) => (i === p.index ? Number(ev.target.value) : x)))}>
                  {Array.from({ length: 12 }, (_, k) => k + 1).map((n) => <option key={n} value={n}>{n === 1 ? "👤 1" : `👥 ${n}`}</option>)}
                </select>
              )}
            </label>
          ))}
          <label><span>Metronome</span><input type="range" min={0} max={1} step={0.05} value={vol.metro} onChange={(ev) => setVol((v) => ({ ...v, metro: Number(ev.target.value) }))} /><b>{Math.round(vol.metro * 100)}%</b></label>
          {beatOk && <label><span>Nhạc beat</span><input type="range" min={0} max={1} step={0.05} value={vol.beat} onChange={(ev) => setVol((v) => ({ ...v, beat: Number(ev.target.value) }))} /><b>{Math.round(vol.beat * 100)}%</b></label>}
        </div>
      )}

      {ready && selected >= 0 && info && (
        <div className="br-stage">
          <div className={`br-inst stage-${stage}`}>
            {stage !== "none" && <StageFxLayer fx={stageFx} />}
            {altoOn ? (
              <AltoSax lit={resting ? null : altoKeysNow} pressed={practice ? pressed : undefined} hint={hint} wrong={wrongKeys}
                onToggle={practice && altoKeysNow ? toggleKey : undefined} label="Saxophone Alto E♭ đọc bè Trumpet B♭" dim={!!altoNow && !altoKeysNow && !resting} />
            ) : (
              <BrassInstrument profile={info.profile} value={resting ? "" : value} midi={resting ? null : fing.midi} label={info.profile.name} />
            )}
            <small className="br-inst-name">{altoOn ? "Saxophone Alto E♭ · đọc bè Trumpet B♭ (thế bấm = nốt viết Trumpet + 7 nửa cung)"
              : `${info.profile.name}${info.transpose ? ` · bè chuyển giọng ${info.transpose > 0 ? "+" : ""}${info.transpose} nửa cung` : ""}`}</small>
            <div className="br-hud" aria-live="polite">
              <div className="br-hud-note">
                <small>NỐT</small>
                <b>{step && !resting ? writtenLabel(e?.byId.get(step.noteId)) : "—"}</b>
                {step && !resting && altoNow && <span className="muted small">Alto {altoName(altoNow)} · âm vang {soundLabel(altoPitch(info, step))}</span>}
                {step && !resting && !altoNow && info.transpose !== 0 && <span className="muted small">Âm thực {soundLabel(step.midi)}</span>}
              </div>
              <div className="br-hud-fing">
                <small>{altoOn ? "THẾ BẤM ALTO" : "THẾ BẤM"}</small>
                <b>{resting || !step ? "Nghỉ" : altoNow ? (altoKeysNow ? saxKeyText(altoKeysNow) : "Vượt tầm Alto") : isSax(info) ? saxText(step) : fingeringText(info.profile, value, false)}</b>
              </div>
              <div className="br-hud-next">
                <small>TIẾP</small>
                <span>{nextStep ? `${writtenLabel(e?.byId.get(nextStep.noteId))} · ${altoNext ? (altoNext.keys ? saxKeyText(altoNext.keys) : "Vượt tầm Alto") : isSax(info) ? saxText(nextStep) : fingeringText(info.profile, fingOf(nextStep).value, false)}` : "—"}</span>
              </div>
              <button type="button" className="br-hud-hear" onClick={hearTarget} disabled={!step} aria-label="Nghe nốt này" title="Nghe nốt này"><Icon name="speaker" size={16} /></button>
            </div>
            {altoNow && altoNow.outOfRange && !resting && (
              <p className={`br-alto-warn${altoNow.octave ? " ok" : ""}`} role="status">
                {altoNow.octave
                  ? `Nốt này quy ra Alto là ${soundLabel(altoNow.written - 12 * altoNow.octave)}, vượt tầm Alto. Giáo viên cho chơi ${altoNow.octave > 0 ? "cao" : "thấp"} hơn một quãng tám: ${altoName(altoNow)}.`
                  : `⚠ Nốt này quy ra Alto là ${altoName(altoNow)}, vượt tầm Alto (Si♭3 – Fa♯6). Giáo viên quyết định có cho chơi khác quãng tám không.`}
              </p>
            )}
            {altoOn && !practice && altoOutBars.length > 0 && (
              <p className="br-alto-warn">Bè này có {altoOut.length} nốt vượt tầm Alto, ở ô {altoOutBars.slice(0, 12).join(", ")}{altoOutBars.length > 12 ? "…" : ""}.{info.config.alto_octave ? " Giáo viên đã cho chơi khác quãng tám." : ""}</p>
            )}
            {altoOn && practice && (
              <div className="br-alto-act">
                {altoKeysNow ? (<>
                  <button type="button" className="primary" onClick={checkKeys}>Kiểm tra thế bấm</button>
                  <button type="button" onClick={() => { setPressed(new Set()); setWrongKeys(null); }} disabled={!pressed.size}>Bỏ bấm hết</button>
                </>) : (
                  <button type="button" className="primary" onClick={() => { setFeedback("Đã bỏ qua nốt vượt tầm Alto."); advance(false); }}>Bỏ qua nốt này</button>
                )}
                <StudioCheck label="Gợi ý phím" on={hint} set={setHint} />
              </div>
            )}
            {info.config.fingering_note && <span className="br-inst-tip muted small">{info.config.fingering_note}</span>}
          </div>
        </div>
      )}

      {practice && (
        <div className={`br-tuner st-${tuner.state}`} aria-live="polite">
          <div className="br-tuner-meter" aria-label="Độ lệch cao độ">
            <span className="zone" />
            <span className="needle" style={{ left: `${50 + (centsShown ?? 0)}%`, opacity: centsShown === null ? 0.25 : 1 }} />
            <i style={{ left: "0%" }}>−50</i><i style={{ left: "50%" }}>0</i><i style={{ left: "100%" }}>+50</i>
          </div>
          <div className="br-tuner-text">
            <b>{tuner.state === "good" ? "Đúng cao độ · giữ hơi ổn định" : tuner.state === "bad" ? (tuner.cents! > 0 ? "Cao quá, hạ nhẹ xuống" : "Thấp quá, nâng lên") : tuner.state === "release" ? "Nhả hơi rồi thổi nốt kế" : tuner.state === "listen" ? "Chỉnh cao độ cho vào vùng xanh" : "Thổi nốt đang sáng"}</b>
            <span className="muted small">{tuner.cents !== null ? `${tuner.cents > 0 ? "+" : ""}${Math.round(tuner.cents)} cent` : "±10 cent"} · Nốt {Math.max(0, target) + 1}/{steps.length} · ✓ {score.ok} · ✗ {score.wrong}</span>
          </div>
          {!calm && flowers > 0 && <span key={flowers} className="br-flower" aria-hidden>🌸</span>}
        </div>
      )}

      <div className="dr-status" aria-live="polite">
        <span>Ô {bar}/{bars || 1}</span>
        <span className="dr-feedback">{feedback}</span>
      </div>
      {ready && <div className="dr-score"><TimelineView source={source} pxPerSecond={140} calm={calm} onSeek={(t) => void onSeek(t)} kind="staff"
        playing={playing} onPlay={() => void togglePlay()} onRestart={() => void restart()}
        extra={selected >= 0 && parts.filter((p) => p.visible).length > 1 ? (
          <button type="button" className={`tl-full${showAll ? " on" : ""}`} aria-pressed={showAll} onClick={() => setShowAll((v) => !v)} title="Xem cả tổng phổ trong khi học bè này">🎼 Tổng phổ</button>
        ) : null} /></div>}
      {ready && info && selected >= 0 && !showAll && (
        <details className="br-intro">
          <summary>Cách thổi {info.profile.name}</summary>
          <p>{info.profile.intro}</p>
          {config.intro && <p>{config.intro}</p>}
        </details>
      )}
      {config.beat && <audio ref={beatRef} src={config.beat} preload="auto" />}
    </div>
  );
}
