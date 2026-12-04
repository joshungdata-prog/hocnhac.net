"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  beatTicks, buildScoreLayout, buildTimeline, CountVoice, displayXml, extractMxl, filterHandXml, hitTest, isZip, parseMusicXml,
  PianoSampler, playheadAt, PPQ, Transport, transposeXml, LYRIC_COLOR, NOTE_NAME_COLOR, type HandMode, type PlayheadState, type Score, type ScoreLayout, type Timeline,
} from "@hocnhac/music-engine";
import type { LessonForPlayer } from "@/lib/lesson";
import TimelineView, { type TimelineKind, type TimelineSource } from "./TimelineView";
import { inkNoteNameLyrics, readOsmdLayout, setLyricColor, type OsmdLike } from "./osmd-layout";

type Status = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready" };

/** Cách xem bài: đổi cái nào thì đọc lại và vẽ lại bản nhạc. */
interface View {
  hand: HandMode;
  transpose: number;
  noteNames: boolean;
  lyrics: boolean;
}

interface Engine {
  score: Score;
  tl: Timeline;
  /** MusicXML gốc của bài (trước khi chọn tay / dịch giọng). */
  source: string;
  layout: ScoreLayout | null;
  osmd: (OsmdLike & { render(): void; load(xml: string): Promise<unknown> }) | null;
  ctx: AudioContext | null;
  piano: PianoSampler | null;
  voice: CountVoice | null;
  transport: Transport | null;
  last: PlayheadState | undefined;
}

const mediaUrl = (id: string, kind: "xml" | "beat" | "vocal") => `/api/bai-hoc/${encodeURIComponent(id)}/media/${kind}`;

export default function LessonPlayer({ lesson }: { lesson: LessonForPlayer }) {
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(lesson.tempo);
  const [position, setPosition] = useState({ measure: "", progress: 0 });
  const [loop, setLoop] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const [view, setView] = useState<View>({ hand: "both", transpose: 0, noteNames: false, lyrics: true });
  const [fullscreen, setFullscreen] = useState(false);
  /** Chế độ xem: bản nhạc (Sheet) hoặc thanh nốt chạy ngang (Timeline kiểu ASA). */
  const [mode, setMode] = useState<"sheet" | "timeline">("sheet");
  const [pxPerSecond, setPxPerSecond] = useState(140);
  /** Timeline: khuông nhạc (mặc định) hoặc thanh nốt kiểu piano roll. */
  const [tlKind, setTlKind] = useState<TimelineKind>("staff");
  const viewRef = useRef(view);
  viewRef.current = view;
  const playerRef = useRef<HTMLDivElement>(null);
  const [opt, setOpt] = useState({
    piano: !lesson.hasBeat,
    beat: lesson.hasBeat,
    vocal: false,
    metronome: false,
    countIn: true,
    ball: true,
    cursor: true,
    calm: false,
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const scoreRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  /** Lớp chứa các viên bi (mỗi làn bè/khuông một viên). */
  const ballsRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLCanvasElement>(null);
  /** Các vị trí gần đây của viên bi (tọa độ bản nhạc) để vẽ vệt sáng. */
  const trails = useRef<{ x: number; y: number; t: number }[][]>([]);
  const beatRef = useRef<HTMLAudioElement>(null);
  const vocalRef = useRef<HTMLAudioElement>(null);
  const eng = useRef<Engine | null>(null);
  const optRef = useRef(opt);
  optRef.current = opt;

  // 1. Tải và đọc bản nhạc, vẽ bằng OSMD.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(mediaUrl(lesson.id, "xml"));
        if (!res.ok) {
          const why = (await res.text().catch(() => "")).slice(0, 200);
          throw new Error(res.status === 403 ? "Bạn chưa có quyền mở bài này." : `Không tải được bản nhạc. ${why}`.trim());
        }
        const bytes = new Uint8Array(await res.arrayBuffer());
        const source = isZip(bytes) ? extractMxl(bytes) : new TextDecoder().decode(bytes);
        const score = parseMusicXml(source);
        const tl = buildTimeline(score, { fixedBpm: lesson.tempo });
        if (cancelled) return;
        eng.current = { score, tl, source, layout: null, osmd: null, ctx: null, piano: null, voice: null, transport: null, last: undefined };
        const { OpenSheetMusicDisplay } = await import("opensheetmusicdisplay");
        if (cancelled || !scoreRef.current) return;
        const osmd = new OpenSheetMusicDisplay(scoreRef.current, {
          autoResize: false,
          backend: "svg",
          drawTitle: true,
          drawPartNames: false,
          drawMeasureNumbers: lesson.showMeasureNumbers,
          followCursor: false,
          disableCursor: true,
          coloringEnabled: true,
        } as ConstructorParameters<typeof OpenSheetMusicDisplay>[1]);
        setLyricColor(osmd, LYRIC_COLOR);
        await osmd.load(displayXml(source, { lyrics: true }));
        if (cancelled) return;
        eng.current.osmd = osmd as unknown as Engine["osmd"];
        relayout();
        setStatus({ kind: "ready" });
      } catch (err) {
        if (!cancelled) setStatus({ kind: "error", message: err instanceof Error ? err.message : "Không mở được bài." });
      }
    })();
    return () => {
      cancelled = true;
      eng.current?.transport?.dispose();
      void eng.current?.ctx?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  /**
   * Chọn tay / dịch giọng / tên nốt / lời: tạo lại bản để phát và bản để vẽ từ MusicXML gốc.
   * Các ô nhịp giữ nguyên nên vị trí đang phát (tick) vẫn đúng sau khi đổi.
   */
  const appliedView = useRef<View>({ hand: "both", transpose: 0, noteNames: false, lyrics: true });
  useEffect(() => {
    const e = eng.current;
    if (!e?.osmd || status.kind !== "ready") return;
    const prev = appliedView.current;
    if (prev.hand === view.hand && prev.transpose === view.transpose && prev.noteNames === view.noteNames && prev.lyrics === view.lyrics) return;
    appliedView.current = view;
    let cancelled = false;
    (async () => {
      try {
        const playXml = transposeXml(filterHandXml(e.source, view.hand), view.transpose);
        if (prev.hand !== view.hand || prev.transpose !== view.transpose) {
          const t = e.transport;
          const wasPlaying = t?.state === "playing";
          const tick = t?.currentTick() ?? 0;
          t?.dispose();
          e.transport = null;
          e.score = parseMusicXml(playXml);
          e.tl = buildTimeline(e.score, { fixedBpm: lesson.tempo });
          e.last = undefined;
          if (e.piano) await e.piano.preload(new Set(e.tl.notes.map((n) => n.midi)));
          if (wasPlaying || tick > 0) {
            const nt = await ensureTransportRef.current();
            if (nt) {
              nt.seek(tick);
              if (wasPlaying) nt.play(tick);
            }
          }
        }
        await e.osmd!.load(displayXml(playXml, { lyrics: view.lyrics, noteNames: view.noteNames }));
        if (!cancelled) relayout();
      } catch (err) {
        setStatus({ kind: "error", message: err instanceof Error ? err.message : "Không đổi được cách xem." });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, status.kind]);

  // Toàn màn hình: cả khung trình phát (thanh điều khiển + bản nhạc).
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === playerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = async () => {
    const el = playerRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (el.requestFullscreen) await el.requestFullscreen();
      else el.webkitRequestFullscreen?.();
    } catch {
      /* trình duyệt không cho */
    }
  };

  /** Vẽ lại và lập lại bản đồ tọa độ (đổi kích thước, xoay, toàn màn hình). */
  const relayout = useCallback(() => {
    const e = eng.current;
    const host = scoreRef.current;
    if (!e?.osmd || !host) return;
    e.osmd.render();
    if (viewRef.current.noteNames) inkNoteNameLyrics(e.osmd, NOTE_NAME_COLOR);
    const svg = host.querySelector("svg");
    const hr = host.getBoundingClientRect();
    const sr = svg?.getBoundingClientRect();
    const offset = sr ? { x: sr.left - hr.left, y: sr.top - hr.top } : { x: 0, y: 0 };
    const drawn = readOsmdLayout(e.osmd, offset);
    e.layout = buildScoreLayout(e.score, e.tl, drawn.notes, drawn.measures);
    e.last = undefined;
    paint(e.transport?.currentTick() ?? 0, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const host = wrapRef.current;
    if (!host) return;
    let w = host.clientWidth;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      // Đang ở Timeline (bản nhạc bị ẩn): không vẽ lại ở độ rộng 0.
      if (host.clientWidth < 50 || Math.abs(host.clientWidth - w) < 8) return;
      w = host.clientWidth;
      clearTimeout(timer);
      timer = setTimeout(relayout, 150);
    });
    ro.observe(host);
    return () => {
      ro.disconnect();
      clearTimeout(timer);
    };
  }, [relayout]);

  /**
   * Vệt sáng sau viên bi: lưu các vị trí trong ~0,45 giây gần nhất và vẽ thành đuôi sao chổi mờ dần
   * trên một canvas bằng đúng khung nhìn (không phải cả bản nhạc, để nhẹ trên điện thoại).
   */
  const drawTrail = useCallback((balls: ({ x: number; y: number; resting: boolean } | null)[]) => {
    const cv = trailRef.current;
    const wrap = wrapRef.current;
    if (!cv || !wrap) return;
    const now = performance.now();
    const all = trails.current;
    all.length = Math.max(all.length, balls.length);
    for (let lane = 0; lane < all.length; lane++) {
      const pts = (all[lane] ??= []);
      const ball = balls[lane];
      if (ball && !ball.resting) {
        const lastPt = pts.at(-1);
        // Sang dòng mới hoặc tua: bắt đầu vệt mới.
        if (lastPt && (Math.abs(ball.y - lastPt.y) > 60 || ball.x < lastPt.x - 4)) pts.length = 0;
        pts.push({ x: ball.x, y: ball.y, t: now });
      } else if (!ball) pts.length = 0;
      while (pts.length && now - pts[0].t > 450) pts.shift();
    }

    const dpr = window.devicePixelRatio || 1;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
    }
    cv.style.transform = `translate3d(${wrap.scrollLeft}px, ${wrap.scrollTop}px, 0)`;
    const g = cv.getContext("2d");
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    // Cùng độ lệch với viên bi (vẽ phía trên đầu nốt).
    const ox = 6 - wrap.scrollLeft;
    const oy = -17 - wrap.scrollTop;
    g.lineCap = "round";
    g.shadowColor = "rgba(255,140,26,.85)";
    g.shadowBlur = 10;
    for (const pts of all) for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (a.x === b.x && a.y === b.y) continue;
      const k = 1 - (now - b.t) / 450;
      g.strokeStyle = `rgba(255,178,74,${(0.75 * k).toFixed(3)})`;
      g.lineWidth = 2 + 7 * k;
      g.beginPath();
      g.moveTo(a.x + ox, a.y + oy);
      g.lineTo(b.x + ox, b.y + oy);
      g.stroke();
    }
  }, []);

  /** Đặt vạch, viên bi và cuộn theo tick hiện tại. */
  const paint = useCallback((tick: number, force = false) => {
    const e = eng.current;
    if (!e?.layout) return;
    const o = optRef.current;
    const ph = playheadAt(e.score, e.tl, e.layout, tick, e.last, { hop: !o.calm });
    const cur = cursorRef.current;
    if (cur) {
      if (ph.cursor && o.cursor) {
        cur.style.display = "block";
        cur.style.transform = `translate3d(${ph.cursor.x}px, ${ph.cursor.top - 8}px, 0)`;
        cur.style.height = `${ph.cursor.bottom - ph.cursor.top + 16}px`;
      } else cur.style.display = "none";
    }
    const layer = ballsRef.current;
    if (layer) {
      while (layer.childElementCount < ph.balls.length) {
        const d = document.createElement("div");
        d.className = "glow-ball";
        layer.appendChild(d);
      }
      ph.balls.forEach((b, lane) => {
        const el = layer.children[lane] as HTMLDivElement;
        if (!b || !o.ball) {
          el.style.display = "none";
          return;
        }
        el.style.display = "block";
        el.style.transform = `translate3d(${b.x + 6}px, ${b.y - 17}px, 0)`;
        el.classList.toggle("resting", b.resting);
        if (!o.calm && !b.resting && b.noteId !== e.last?.balls[lane]?.noteId) {
          el.classList.remove("hit");
          void el.offsetWidth;
          el.classList.add("hit");
        }
      });
      for (let k = ph.balls.length; k < layer.childElementCount; k++) (layer.children[k] as HTMLDivElement).style.display = "none";
    }
    drawTrail(o.ball && !o.calm && e.transport?.state === "playing" ? ph.balls : []);
    // Tự cuộn khi vạch gần mép dưới/trên vùng nhìn.
    const wrap = wrapRef.current;
    if (wrap && ph.cursor && (force || e.transport?.state === "playing")) {
      const top = ph.cursor.top;
      const bottom = ph.cursor.bottom;
      const view = wrap.scrollTop;
      const h = wrap.clientHeight;
      if (top < view + 24 || bottom > view + h - 40) {
        wrap.scrollTo({ top: Math.max(0, top - 60), behavior: o.calm ? "auto" : "smooth" });
      }
    }
    if (ph.stepIndex >= 0 && ph.stepIndex !== e.last?.stepIndex) {
      const st = e.tl.steps[ph.stepIndex];
      setPosition({ measure: e.score.measures[st.measure]?.number ?? "", progress: tick / Math.max(1, e.tl.durationTicks) });
    }
    e.last = ph;
  }, [drawTrail]);

  // 2. Vòng vẽ theo khung hình: chỉ đọc đồng hồ, không điều khiển thời gian.
  useEffect(() => {
    let raf = 0;
    const loopFn = () => {
      const t = eng.current?.transport;
      if (t?.state === "playing") paint(t.currentTick());
      raf = requestAnimationFrame(loopFn);
    };
    raf = requestAnimationFrame(loopFn);
    return () => cancelAnimationFrame(raf);
  }, [paint]);

  /** Đếm vào 2 ô nhịp như bản cũ, theo nhịp của ô đầu bài. */
  const countInPlan = useCallback(() => {
    const e = eng.current;
    if (!e || !optRef.current.countIn) return null;
    const ts = e.score.measures.find((m) => !m.implicit)?.timeSignature ?? e.score.measures[0]?.timeSignature;
    if (!ts) return null;
    return { beats: ts.beats, beatType: ts.beatType, unitTicks: Math.round((4 * PPQ) / ts.beatType), voice: e.voice };
  }, []);

  /** Tạo âm thanh ở lần bấm phát đầu tiên (trình duyệt yêu cầu thao tác người dùng). */
  const ensureTransport = useCallback(async () => {
    const e = eng.current;
    if (!e) return null;
    if (!e.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      e.ctx = new Ctx({ latencyHint: "interactive" });
      e.piano = new PianoSampler(e.ctx, "/audio/piano-salamander/");
      e.voice = new CountVoice(e.ctx, "/audio/count-voice/");
      await Promise.all([e.piano.preload(new Set(e.tl.notes.map((n) => n.midi))), e.voice.load()]);
    }
    if (!e.transport) {
      const tracks = [];
      if (beatRef.current && lesson.hasBeat) tracks.push({ media: beatRef.current, lead: Math.max(0, lesson.offsets?.beat ?? 0) });
      if (vocalRef.current && lesson.hasVocal) tracks.push({ media: vocalRef.current, lead: Math.max(0, lesson.offsets?.demo ?? 0) });
      e.transport = new Transport(e.ctx, e.tl, {
        instrument: e.piano,
        beats: beatTicks(e.score, e.tl),
        metronome: optRef.current.metronome,
        tracks,
        rate: bpm / lesson.tempo,
        muted: () => !optRef.current.piano,
        countIn: countInPlan(),
        onEnded: () => setPlaying(false),
      });
    }
    await e.ctx.resume();
    return e.transport;
  }, [bpm, lesson.hasBeat, lesson.hasVocal, lesson.tempo]);

  const ensureTransportRef = useRef(ensureTransport);
  ensureTransportRef.current = ensureTransport;

  const togglePlay = useCallback(async () => {
    const t = await ensureTransport();
    if (!t) return;
    if (t.state === "playing") {
      t.pause();
      setPlaying(false);
    } else {
      t.play();
      setPlaying(true);
    }
  }, [ensureTransport]);

  const restart = useCallback(async () => {
    const t = await ensureTransport();
    if (!t) return;
    const start = loop.a ?? 0;
    if (t.state === "playing") t.play(start);
    else {
      t.seek(start);
      paint(start, true);
    }
  }, [ensureTransport, loop.a, paint]);

  // Phím cách: phát/dừng khi không gõ chữ.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement | null;
      if (ev.code !== "Space" || el?.closest("input, textarea, select, [contenteditable=true]")) return;
      ev.preventDefault();
      void togglePlay();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay]);

  // Đồng bộ các tùy chọn vào engine.
  useEffect(() => {
    const t = eng.current?.transport;
    t?.setMetronome(opt.metronome);
    t?.setCountIn(countInPlan());
    // Beat/Vocal là file thu sẵn, chưa đổi tông được: tạm tắt khi dịch giọng.
    if (beatRef.current) beatRef.current.muted = !opt.beat || view.transpose !== 0;
    if (vocalRef.current) vocalRef.current.muted = !opt.vocal || view.transpose !== 0;
    const tick = t?.currentTick() ?? 0;
    paint(tick, false);
  }, [opt, view.transpose, paint, countInPlan]);

  useEffect(() => {
    eng.current?.transport?.setRate(bpm / lesson.tempo);
  }, [bpm, lesson.tempo]);

  useEffect(() => {
    const t = eng.current?.transport;
    if (!t) return;
    t.setLoop(loop.a !== null && loop.b !== null && loop.b > loop.a ? { start: loop.a, end: loop.b } : null);
  }, [loop]);

  const onScoreClick = useCallback(async (ev: React.MouseEvent) => {
    const e = eng.current;
    const host = scoreRef.current;
    if (!e?.layout || !host) return;
    const r = host.getBoundingClientRect();
    const tick = hitTest(e.tl, e.layout, ev.clientX - r.left, ev.clientY - r.top, e.transport?.currentTick() ?? 0);
    if (tick === null) return;
    const t = await ensureTransport();
    t?.seek(tick);
    paint(tick, false);
  }, [ensureTransport, paint]);

  const timelineSource = useCallback((): TimelineSource | null => {
    const e = eng.current;
    if (!e) return null;
    return { score: e.score, tl: e.tl, tick: () => e.transport?.currentTick() ?? 0 };
  }, []);
  const onTimelineSeek = useCallback(async (tick: number) => {
    const t = await ensureTransport();
    t?.seek(tick);
    paint(tick, false);
  }, [ensureTransport, paint]);

  /** A = đầu bước đang phát; B = cuối ô nhịp đang phát. */
  const markLoop = (which: "a" | "b") => {
    const e = eng.current;
    if (!e) return;
    const tick = e.transport?.currentTick() ?? 0;
    const occ = e.tl.occurrences.find((o) => tick >= o.playTick && tick < o.playTick + o.durationTicks) ?? e.tl.occurrences.at(-1);
    if (!occ) return;
    setLoop((l) => (which === "a" ? { ...l, a: occ.playTick } : { ...l, b: occ.playTick + occ.durationTicks }));
  };

  const toggle = (k: keyof typeof opt) => setOpt((o) => ({ ...o, [k]: !o[k] }));
  const loopOn = loop.a !== null && loop.b !== null && loop.b > loop.a;

  return (
    <div className={`player${fullscreen ? " is-fullscreen" : ""}`} ref={playerRef}>
      <div className="player-bar" role="toolbar" aria-label="Điều khiển phát">
        <button type="button" onClick={restart} title="Phát lại từ đầu" aria-label="Phát lại từ đầu">⏮</button>
        <button type="button" className="primary" onClick={togglePlay} disabled={status.kind !== "ready"} aria-label={playing ? "Dừng" : "Phát"}>
          {playing ? "⏸" : "▶"}
        </button>
        <label className="tempo">
          <span>Tempo</span>
          <input
            type="range" min={lesson.tempoMin} max={lesson.tempoMax} value={bpm}
            onChange={(ev) => setBpm(Number(ev.target.value))} aria-label="Tempo"
          />
          <input
            type="number" min={lesson.tempoMin} max={lesson.tempoMax} value={bpm}
            onChange={(ev) => setBpm(Math.max(lesson.tempoMin, Math.min(lesson.tempoMax, Number(ev.target.value) || lesson.tempo)))}
            aria-label="Số tempo"
          />
        </label>
        <div className="group">
          <button type="button" className={loop.a !== null ? "on" : ""} onClick={() => markLoop("a")} title="Đặt điểm A">A</button>
          <button type="button" className={loop.b !== null ? "on" : ""} onClick={() => markLoop("b")} title="Đặt điểm B">B</button>
          {(loop.a !== null || loop.b !== null) && (
            <button type="button" onClick={() => setLoop({ a: null, b: null })} title="Bỏ A-B">✕</button>
          )}
          {loopOn && <span className="badge">A-B</span>}
        </div>
        <div className="group toggles">
          <Toggle on={opt.piano} onClick={() => toggle("piano")}>Piano</Toggle>
          {lesson.hasBeat && <Toggle on={opt.beat} onClick={() => toggle("beat")}>Beat</Toggle>}
          {lesson.hasVocal && <Toggle on={opt.vocal} onClick={() => toggle("vocal")}>Vocal</Toggle>}
          <Toggle on={opt.metronome} onClick={() => toggle("metronome")}>Metronome</Toggle>
          <Toggle on={opt.countIn} onClick={() => toggle("countIn")}>Đếm vào</Toggle>
          <Toggle on={opt.ball} onClick={() => toggle("ball")}>Viên bi</Toggle>
          <Toggle on={opt.cursor} onClick={() => toggle("cursor")}>Vạch</Toggle>
          <Toggle on={opt.calm} onClick={() => toggle("calm")}>Giảm chuyển động</Toggle>
        </div>
        <div className="group" role="group" aria-label="Chọn tay">
          {(["both", "right", "left"] as const).map((h) => (
            <Toggle key={h} on={view.hand === h} onClick={() => setView((v) => ({ ...v, hand: h }))}>
              {h === "both" ? "Hai tay" : h === "right" ? "Tay phải" : "Tay trái"}
            </Toggle>
          ))}
        </div>
        <div className="group">
          <label className="tempo">
            <span>Tông</span>
            <select
              value={view.transpose}
              onChange={(ev) => setView((v) => ({ ...v, transpose: Number(ev.target.value) }))}
              aria-label="Dịch giọng (nửa cung)"
            >
              {Array.from({ length: 25 }, (_, i) => i - 12).map((k) => (
                <option key={k} value={k}>{k > 0 ? `+${k}` : k}</option>
              ))}
            </select>
          </label>
          {view.transpose !== 0 && (lesson.hasBeat || lesson.hasVocal) && <span className="badge">Beat/Vocal tạm tắt khi đổi tông</span>}
          <Toggle on={view.noteNames} onClick={() => setView((v) => ({ ...v, noteNames: !v.noteNames }))}>Tên nốt</Toggle>
          <Toggle on={view.lyrics} onClick={() => setView((v) => ({ ...v, lyrics: !v.lyrics }))}>Lời</Toggle>
          <button type="button" className={fullscreen ? "on" : ""} onClick={toggleFullscreen} aria-pressed={fullscreen} title={fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}>⛶</button>
        </div>
        <span className="pos" aria-live="off">Ô {position.measure || "–"}</span>
        <div className="progress" aria-hidden="true"><span style={{ width: `${(position.progress * 100).toFixed(1)}%` }} /></div>
      </div>

      {status.kind === "error" && <p className="error">{status.message}</p>}
      {status.kind === "loading" && <p className="muted">Đang tải bản nhạc…</p>}

      <div className="mode-tabs" role="tablist" aria-label="Chế độ xem">
        <button type="button" role="tab" aria-selected={mode === "sheet"} className={mode === "sheet" ? "on" : ""} onClick={() => setMode("sheet")}>Bản nhạc</button>
        <button type="button" role="tab" aria-selected={mode === "timeline"} className={mode === "timeline" ? "on" : ""} onClick={() => setMode("timeline")}>Timeline</button>
        {mode === "timeline" && (
          <div className="seg" role="group" aria-label="Kiểu Timeline">
            <button type="button" aria-pressed={tlKind === "staff"} className={tlKind === "staff" ? "on" : ""} onClick={() => setTlKind("staff")}>Khuông nhạc</button>
            <button type="button" aria-pressed={tlKind === "roll"} className={tlKind === "roll" ? "on" : ""} onClick={() => setTlKind("roll")}>Thanh nốt</button>
          </div>
        )}
        {mode === "timeline" && (
          <label className="tempo">
            <span>Thu/phóng</span>
            <input type="range" min={60} max={320} value={pxPerSecond} onChange={(ev) => setPxPerSecond(Number(ev.target.value))} aria-label="Độ rộng thời gian" />
          </label>
        )}
      </div>
      {mode === "timeline" && status.kind === "ready" && (
        <TimelineView source={timelineSource} pxPerSecond={pxPerSecond} calm={opt.calm} onSeek={onTimelineSeek} kind={tlKind} />
      )}

      <div className="score-wrap" ref={wrapRef} hidden={mode === "timeline"}>
        <div className="score" ref={scoreRef} onClick={onScoreClick} />
        <div className="playhead" ref={cursorRef} aria-hidden="true" />
        <canvas className="ball-trail" ref={trailRef} aria-hidden="true" />
        <div className={`balls${opt.calm ? " calm" : ""}`} ref={ballsRef} aria-hidden="true" />
      </div>

      {lesson.hasBeat && <audio ref={beatRef} src={mediaUrl(lesson.id, "beat")} preload="auto" />}
      {lesson.hasVocal && <audio ref={vocalRef} src={mediaUrl(lesson.id, "vocal")} preload="auto" />}
      <p className="muted small">Bấm vào bản nhạc để tua tới nốt đó. Phím cách: phát/dừng. Tempo gốc của bài: {lesson.tempo}. Âm piano: Salamander Grand Piano, CC BY 3.0. Giọng đếm: Piper, mô hình LibriTTS (CC BY 4.0).</p>
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={on ? "on" : ""} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}
