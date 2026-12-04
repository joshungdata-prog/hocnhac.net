"use client";
/**
 * Xướng âm (viết lại từ module solfege V4.102 của web cũ).
 * Hát đúng tên nốt để nhân vật bước tới; có micro bắt cao độ, phím ảo, bản nhạc sáng nốt và hai chế độ đọc.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  demoLane, extractMxl, isZip, MicStabilizer, parseMusicXml, solfegeLanes, solfegeName, solfegeNameOctave, SolfegeGame,
  type Clef, type Note, type ReadingMode, type Score, type SolfegeLane, type WrongPolicy,
} from "@hocnhac/music-engine";
import { BeatScheduler, SolfegeAudio, type ToneType } from "./audio";
import { geometry, paintScene, SCENE_STYLES, SceneState, type Level, type SceneStyle, type Voice } from "./scene";
import { paintStrip, STRIP_HEIGHT, stripHit, stripXs, type StripLayout } from "./staffStrip";

export interface SolfegeConfig {
  xml?: string;
  tempo?: number | string;
}

interface Info {
  message: string;
  heard: number | null;
  cents: number | null;
  expected: number | null;
  next: number | null;
  hits: number;
  bad: number;
  total: number;
  playing: boolean;
  phase: string;
  finished: boolean;
  grade: { pitch: number; timing: number };
}

type MicState = "off" | "asking" | "on" | "denied" | "unsupported";

const KEY_LO = 48, KEY_HI = 84;
const BLACK = new Set([1, 3, 6, 8, 10]);
const TREBLE: Clef = { sign: "G", line: 2, octaveChange: 0 };

export default function SolfegeTrainer({ config }: { config: SolfegeConfig }) {
  const stageRef = useRef<HTMLCanvasElement>(null);
  const stripRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const game = useRef(new SolfegeGame()).current;
  const scene = useRef(new SceneState()).current;
  const audio = useRef<SolfegeAudio | null>(null);
  const beats = useRef(new BeatScheduler()).current;
  const strip = useRef<StripLayout>({ xs: [], scroll: 0 }).current;
  const mic = useRef<{ stream: MediaStream; analyser: AnalyserNode; timer: number; stab: MicStabilizer; buf: Float32Array<ArrayBuffer> } | null>(null);
  const hearRef = useRef<{ heard: number | null; cents: number | null; matched: number | null }>({ heard: null, cents: null, matched: null });

  const [score, setScore] = useState<Score | null>(null);
  const [lanes, setLanes] = useState<SolfegeLane[]>([]);
  const [laneId, setLaneId] = useState("");
  const [loadNote, setLoadNote] = useState<string>("Đang tải bản nhạc…");
  const [level, setLevel] = useState<Level>(1);
  // Kiểu hiển thị người học tự chọn, nhớ trên máy này.
  const [style, setStyle] = useState<SceneStyle>("karaoke");
  useEffect(() => {
    try {
      const v = localStorage.getItem("hn-solfege-style");
      if (v && SCENE_STYLES.some((s) => s.key === v)) setStyle(v as SceneStyle);
    } catch {
      /* không có bộ nhớ trình duyệt: dùng mặc định */
    }
  }, []);
  const chooseStyle = (s: SceneStyle) => {
    setStyle(s);
    scene.reset();
    try {
      localStorage.setItem("hn-solfege-style", s);
    } catch {
      /* bỏ qua */
    }
  };
  const [mode, setMode] = useState<ReadingMode>("free");
  const [wrong, setWrong] = useState<WrongPolicy>("retry");
  const [bpm, setBpm] = useState(60);
  const [transpose, setTranspose] = useState(0);
  const [strict, setStrict] = useState(false);
  const [metro, setMetro] = useState(false);
  const [drum, setDrum] = useState(false);
  const [harmony, setHarmony] = useState(false);
  const [sens, setSens] = useState(0.5);
  const [volume, setVolume] = useState(0.8);
  const [toneType, setToneType] = useState<ToneType>("triangle");
  const [showKeys, setShowKeys] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [micState, setMicState] = useState<MicState>("off");
  const [width, setWidth] = useState(0);
  const [info, setInfo] = useState<Info>({ message: "Sẵn sàng", heard: null, cents: null, expected: null, next: null, hits: 0, bad: 0, total: 0, playing: false, phase: "idle", finished: false, grade: { pitch: 0, timing: 0 } });

  const opts = useRef({ metro, drum, harmony, level, toneType, style });
  opts.current = { metro, drum, harmony, level, toneType, style };

  const lane = useMemo(() => lanes.find((l) => l.id === laneId) ?? lanes[0] ?? null, [lanes, laneId]);
  const byId = useMemo(() => new Map<number, Note>((score?.notes ?? []).map((n) => [n.id, n])), [score]);
  const laneClef = useMemo<{ clef: Clef; fifths: number }>(() => {
    const first = lane?.notes.map((n) => byId.get(n.noteId)).find(Boolean);
    return { clef: first?.clef ?? TREBLE, fifths: first?.keyFifths ?? 0 };
  }, [lane, byId]);

  const getAudio = useCallback(() => {
    if (!audio.current) audio.current = new SolfegeAudio();
    return audio.current;
  }, []);

  // 1. Tải bản nhạc (qua route có kiểm quyền); không có hoặc lỗi thì dùng bài mẫu như bản cũ.
  useEffect(() => {
    let cancelled = false;
    const cfgTempo = Number(config.tempo);
    const useDemo = (why: string) => {
      if (cancelled) return;
      setScore(null);
      setLanes([demoLane()]);
      setLaneId("demo");
      setBpm(Number.isFinite(cfgTempo) && cfgTempo >= 30 ? Math.min(300, cfgTempo) : 60);
      setLoadNote(why);
    };
    if (!config.xml) {
      useDemo("Bài này chưa gắn bản nhạc riêng, đang dùng bài mẫu Đô trưởng.");
      return;
    }
    (async () => {
      try {
        const res = await fetch(config.xml!);
        if (!res.ok) throw new Error(res.status === 403 ? "Bạn chưa có quyền mở bản nhạc này." : `Không tải được bản nhạc (mã ${res.status}).`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        const sc = parseMusicXml(isZip(bytes) ? extractMxl(bytes) : new TextDecoder().decode(bytes));
        const ls = solfegeLanes(sc);
        if (!ls.length) throw new Error("Bản nhạc không có nốt để hát.");
        if (cancelled) return;
        setScore(sc);
        setLanes(ls);
        setLaneId(ls[0].id);
        const xmlTempo = sc.tempos[0]?.bpm;
        setBpm(Math.round(Math.max(30, Math.min(300, Number.isFinite(cfgTempo) && cfgTempo >= 30 ? cfgTempo : xmlTempo || 60))));
        setLoadNote("");
      } catch (e) {
        useDemo(`${e instanceof Error ? e.message : "Không đọc được bản nhạc."} Đang dùng bài mẫu.`);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [config.xml, config.tempo]);

  // 2. Nạp bè đang chọn vào trò chơi.
  useEffect(() => {
    if (!lane) return;
    const ts = score?.measures[0]?.timeSignature;
    game.load(lane.notes, ts ? ts.beats * (4 / (ts.beatType || 4)) : 4);
    scene.reset();
    strip.scroll = 0;
    beats.reset();
  }, [lane, score, game, scene, strip, beats]);

  useEffect(() => {
    game.readingMode = mode;
    game.wrongPolicy = wrong;
    game.bpm = bpm;
    game.transpose = transpose;
    game.strict = strict;
  }, [game, mode, wrong, bpm, transpose, strict]);
  useEffect(() => {
    if (mic.current) mic.current.stab.sensitivity = sens;
  }, [sens]);
  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);
  // Đổi chế độ hoặc chuyển giọng giữa chừng: làm lại từ đầu cho rõ ràng.
  useEffect(() => {
    game.reset();
    scene.reset();
    beats.reset();
  }, [mode, transpose, game, scene, beats]);

  // 3. Kích thước.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.round(el.clientWidth)));
    ro.observe(el);
    setWidth(Math.round(el.clientWidth));
    return () => ro.disconnect();
  }, []);
  const stageH = Math.round(Math.max(300, Math.min(420, width * 0.44)));
  useEffect(() => {
    strip.xs = stripXs(game, width);
  }, [width, lane, game, strip]);

  // 4. Vòng vẽ.
  useEffect(() => {
    if (!width) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const sc = stageRef.current, st = stripRef.current;
    if (!sc || !st) return;
    sc.width = width * dpr;
    sc.height = stageH * dpr;
    st.width = width * dpr;
    st.height = STRIP_HEIGHT * dpr;
    const g = sc.getContext("2d")!, gs = st.getContext("2d")!;
    let raf = 0, last = performance.now(), lastInfo = "";
    const frame = (now: number) => {
      const dt = now - last;
      last = now;
      game.update(now, dt);
      const o = opts.current;
      // Âm thanh do trò chơi yêu cầu.
      if (game.sounds.length) {
        const a = getAudio();
        for (const s of game.sounds.splice(0)) {
          if (s.kind === "correct") a.correct();
          else if (s.kind === "wrong") a.wrong();
          else if (s.kind === "harmony" && o.harmony) a.harmony(s.midi);
        }
      }
      // Đọc theo tiết tấu: luôn gõ phách khi đếm vào; khi hát thì theo nút Metronome/Trống.
      if (game.playing && game.readingMode === "rhythm" && (game.phase === "count" || game.phase === "done") && audio.current) {
        const counting = game.q < 0;
        if (counting || o.metro || o.drum) {
          const ts = score?.measures[0]?.timeSignature ?? { beats: 4, beatType: 4 };
          const a = audio.current;
          beats.run(a, game.q + game.countInQ, game.bpm, ts.beats, ts.beatType, (at, strong) => {
            if (counting || o.metro) a.metronome(at, strong);
            if (!counting && o.drum) a.drum(at, strong);
          });
        }
      } else beats.reset();

      scene.updateRange(game, dt, calm);
      const geo = geometry(game, width, stageH, o.level, o.style, scene.range);
      const hv = hearRef.current;
      const voice: Voice = { midi: hv.matched, cents: hv.cents };
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintScene(g, game, scene, geo, now, dt, calm, o.style, voice);
      gs.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintStrip(gs, game, byId, laneClef.clef, laneClef.fifths, width, strip, dt, now, calm);

      // Cập nhật phần chữ (chỉ khi đổi).
      const idx = game.currentIndexAt();
      const exp = game.phase === "done" && !game.finished ? game.expected(idx) : null;
      let nx = idx + 1;
      while (nx < game.notes.length && game.notes[nx].rest) nx++;
      const h = hearRef.current;
      const next: Info = {
        message: game.message, heard: h.heard, cents: h.cents, expected: exp, next: exp != null ? game.expected(nx) : null,
        hits: [...game.hits].filter((i) => !game.notes[i]?.rest).length, bad: game.bad.size, total: game.pitchedCount,
        playing: game.playing, phase: game.phase, finished: game.finished, grade: { ...game.grade },
      };
      const key = JSON.stringify(next);
      if (key !== lastInfo) {
        lastInfo = key;
        setInfo(next);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [width, stageH, game, scene, strip, beats, byId, laneClef, score, getAudio]);

  // 5. Micro.
  const stopMic = useCallback(() => {
    const m = mic.current;
    if (!m) return;
    clearInterval(m.timer);
    m.stream.getTracks().forEach((t) => t.stop());
    mic.current = null;
    hearRef.current = { heard: null, cents: null, matched: null };
    game.hear(null, performance.now());
    setMicState("off");
  }, [game]);
  const startMic = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicState("unsupported");
      return;
    }
    setMicState("asking");
    try {
      const a = getAudio();
      await a.resume();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const src = a.context.createMediaStreamSource(stream);
      const analyser = a.context.createAnalyser();
      analyser.fftSize = 8192;
      src.connect(analyser);
      const stab = new MicStabilizer(sens);
      const buf = new Float32Array(analyser.fftSize);
      const timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        const midi = stab.push(buf, a.context.sampleRate);
        const r = game.hear(midi, performance.now());
        hearRef.current = r && midi != null ? { heard: midi, matched: r.expected != null ? r.matched : midi, cents: r.expected != null ? Math.round((r.matched - r.expected) * 100) : null } : { heard: null, cents: null, matched: null };
      }, 55);
      mic.current = { stream, analyser, timer, stab, buf };
      setMicState("on");
    } catch {
      setMicState("denied");
    }
  }, [game, getAudio, sens]);
  useEffect(() => () => {
    stopMic();
    audio.current?.close();
  }, [stopMic]);

  // 6. Thao tác.
  const start = async () => {
    const a = getAudio();
    a.volume = volume;
    await a.resume();
    if (!game.playing && !game.finished && game.phase === "idle" && micState === "off") startMic();
    game.toggle();
  };
  const restart = () => {
    game.reset();
    scene.reset();
    beats.reset();
  };
  const playKey = (midi: number) => {
    const a = getAudio();
    a.resume();
    a.tone(midi, a.context.currentTime + 0.01, 0.5, 0.09, toneType);
    game.press(midi, "piano", performance.now());
  };
  const playSample = () => {
    const idx = game.currentIndexAt();
    const m = game.expected(idx) ?? game.expected(game.notes.findIndex((n) => !n.rest));
    if (m == null) return;
    const a = getAudio();
    a.resume();
    a.tone(m, a.context.currentTime + 0.01, 0.9, 0.1, toneType);
  };
  const tapStrip = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = stripHit(game, strip, width, e.clientX - r.left, laneClef.fifths);
    if (i < 0) return;
    const m = game.expected(i);
    if (m == null) return;
    const a = getAudio();
    a.resume();
    a.tone(m, a.context.currentTime + 0.01, 0.5, 0.09, toneType);
    // Chỉ nốt đang cần hát mới tính là trả lời; nốt khác chỉ để nghe thử.
    if (i === game.currentIndexAt() || !game.playing) game.press(m, "score", performance.now());
  };

  const started = info.phase !== "idle" || info.finished;
  const steps = [
    { label: "Chọn bè", done: !!lane },
    { label: "Bật micro hoặc phím ảo", done: micState === "on" || showKeys },
    { label: "Bắt đầu hát", done: started },
  ];
  const keys = useMemo(() => Array.from({ length: KEY_HI - KEY_LO + 1 }, (_, i) => KEY_LO + i), []);
  const hint = level === 1 && info.expected != null ? info.expected : null;
  // Sao: tỉ lệ nốt đúng, trừ nốt từng sai; đọc theo tiết tấu tính thêm đúng thời điểm.
  const ratio = info.total ? (info.hits - info.bad) / info.total * (mode === "rhythm" ? 0.5 + (0.5 * info.grade.timing) / info.total : 1) : 0;
  const stars = ratio >= 0.95 ? 3 : ratio >= 0.75 ? 2 : ratio >= 0.4 ? 1 : 0;
  const perfect = info.total > 0 && info.hits === info.total && info.bad === 0 && (mode === "free" || info.grade.timing === info.total);
  const keysRef = useRef<HTMLDivElement>(null);
  // Phím ảo trên điện thoại cuộn ngang: đưa phím gợi ý vào giữa.
  useEffect(() => {
    const el = keysRef.current;
    const k = el?.querySelector<HTMLElement>(".hint");
    if (!el || !k || el.scrollWidth <= el.clientWidth) return;
    const left = k.offsetLeft + (k.closest<HTMLElement>(".wk-wrap")?.offsetLeft ?? 0) - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [hint, showKeys]);
  const tunerPos = info.cents == null ? 50 : Math.max(2, Math.min(98, 50 + info.cents / 2));

  return (
    <div className="solfege" ref={wrapRef}>
      <div className="sf-head">
        <h3>🎼 Chinh phục nốt nhạc</h3>
        <ol className="sf-steps">
          {steps.map((s, i) => <li key={s.label} className={s.done ? "done" : ""}><b>{s.done ? "✓" : i + 1}</b>{s.label}</li>)}
        </ol>
      </div>
      {loadNote && <p className="sf-note muted">{loadNote}</p>}

      <div className="sf-toolbar">
        <button type="button" className="primary" onClick={start} disabled={!lane}>{info.playing ? "⏸ Tạm dừng" : started && !info.finished ? "▶ Tiếp tục" : "▶ Bắt đầu"}</button>
        <button type="button" onClick={restart}>↺ Làm lại</button>
        <button type="button" className={micState === "on" ? "on" : ""} onClick={() => (micState === "on" ? stopMic() : startMic())} aria-pressed={micState === "on"}>
          🎙 {micState === "on" ? "Tắt micro" : micState === "asking" ? "Đang xin quyền…" : "Bật micro"}
        </button>
        <button type="button" className={showKeys ? "on" : ""} onClick={() => setShowKeys((v) => !v)} aria-pressed={showKeys}>🎹 Phím ảo</button>
        <button type="button" onClick={playSample}>🔊 Nghe nốt</button>
        <button type="button" className={showSettings ? "on" : ""} onClick={() => setShowSettings((v) => !v)} aria-expanded={showSettings}>⚙ Cài đặt</button>
      </div>
      {(micState === "denied" || micState === "unsupported") && (
        <p className="sf-warn">
          {micState === "denied" ? "Trình duyệt chưa cho dùng micro. Bấm biểu tượng ổ khóa cạnh địa chỉ trang, cho phép Micro rồi bấm Bật micro lại. Trong lúc đó bạn có thể dùng Phím ảo." : "Trình duyệt này không hỗ trợ micro. Hãy dùng Phím ảo."}
        </p>
      )}

      {showSettings && (
        <div className="sf-settings">
          <label>Bè luyện
            <select value={lane?.id ?? ""} onChange={(e) => setLaneId(e.target.value)}>
              {lanes.map((l) => <option key={l.id} value={l.id}>{l.label} ({l.notes.filter((n) => !n.rest).length} nốt)</option>)}
            </select>
          </label>
          <label>Trình độ
            <select value={level} onChange={(e) => setLevel(Number(e.target.value) as Level)}>
              <option value={1}>Dễ · nốt gần, gợi ý phím</option>
              <option value={2}>Vừa</option>
              <option value={3}>Khó · nốt xa</option>
            </select>
          </label>
          <label>Chế độ
            <select value={mode} onChange={(e) => setMode(e.target.value as ReadingMode)}>
              <option value="free">Đọc tự do (đúng mới đi tiếp)</option>
              <option value="rhythm">Đọc theo tiết tấu (chạy theo nhịp)</option>
            </select>
          </label>
          {mode === "rhythm" && (
            <label>Khi đọc sai
              <select value={wrong} onChange={(e) => setWrong(e.target.value as WrongPolicy)}>
                <option value="retry">Đọc lại từ ô trước</option>
                <option value="continue">Báo sai và đi tiếp</option>
              </select>
            </label>
          )}
          <label>Tempo: <b>{bpm}</b>
            <input type="range" min={30} max={300} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} />
          </label>
          <label>Chuyển giọng: <b>{transpose > 0 ? `+${transpose}` : transpose}</b> nửa cung
            <input type="range" min={-12} max={12} value={transpose} onChange={(e) => setTranspose(Number(e.target.value))} />
          </label>
          <label>Độ nhạy micro: <b>{Math.round(sens * 100)}%</b>
            <input type="range" min={0.1} max={1} step={0.05} value={sens} onChange={(e) => setSens(Number(e.target.value))} />
          </label>
          <label>Âm lượng: <b>{Math.round(volume * 100)}%</b>
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
          </label>
          <label>Âm thanh nốt mẫu
            <select value={toneType} onChange={(e) => setToneType(e.target.value as ToneType)}>
              <option value="triangle">Mềm</option>
              <option value="sine">Tròn</option>
              <option value="square">Rõ</option>
            </select>
          </label>
          <div className="sf-checks">
            <label><input type="checkbox" checked={metro} onChange={(e) => setMetro(e.target.checked)} /> Metronome</label>
            <label><input type="checkbox" checked={drum} onChange={(e) => setDrum(e.target.checked)} /> Trống</label>
            <label><input type="checkbox" checked={harmony} onChange={(e) => setHarmony(e.target.checked)} /> Đệm hợp âm</label>
            <label><input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} /> Bắt buộc đúng quãng tám</label>
          </div>
          {mode === "free" && (metro || drum) && <p className="muted small">Metronome và trống chạy ở chế độ Đọc theo tiết tấu.</p>}
        </div>
      )}

      <div className="sf-styles" role="radiogroup" aria-label="Kiểu luyện">
        {SCENE_STYLES.map((s) => (
          <button key={s.key} type="button" role="radio" aria-checked={style === s.key} className={style === s.key ? "on" : ""} onClick={() => chooseStyle(s.key)}>
            <span aria-hidden>{s.icon}</span> {s.label}
          </button>
        ))}
      </div>
      <div className="sf-stage" style={{ height: stageH }}>
        <canvas ref={stageRef} style={{ width: "100%", height: stageH }} aria-label="Cảnh luyện xướng âm" role="img" />
        {info.finished && (
          <div className="sf-done" role="status">
            <div className="sf-stars" aria-label={`${stars} trên 3 sao`}>{[0, 1, 2].map((i) => <span key={i} className={i < stars ? "on" : ""}>★</span>)}</div>
            <h4>{perfect ? "Tuyệt vời! Hoàn hảo cả bài" : info.hits === info.total ? "Hoàn thành cả bài!" : "Hoàn thành lượt luyện"}</h4>
            <p>Đúng {info.hits}/{info.total} nốt{info.bad ? ` · ${info.bad} nốt cần luyện thêm` : ""}{mode === "rhythm" ? ` · Đúng thời điểm ${info.grade.timing}/${info.total}` : ""}</p>
            <button type="button" className="primary" onClick={restart}>↺ Luyện lại</button>
          </div>
        )}
      </div>

      <div className="sf-info" aria-live="polite">
        <div className="sf-need">
          <small>Cần hát</small>
          <b>{info.expected != null ? solfegeNameOctave(info.expected) : "—"}</b>
          {info.next != null && <small className="muted">tiếp: {solfegeName(info.next)}</small>}
        </div>
        <div className="sf-tuner" title="Kim chỉnh âm: giữa là đúng">
          <small>{micState === "on" ? (info.heard != null ? `Nghe: ${solfegeNameOctave(info.heard)}` : "Đang nghe…") : "Micro tắt"}</small>
          <div className="bar"><i className="mid" /><span className={`needle ${info.cents != null && Math.abs(info.cents) <= 85 ? "ok" : ""}`} style={{ left: `${tunerPos}%`, opacity: info.cents == null ? 0.25 : 1 }} /></div>
          <small className="muted">{info.cents == null ? " " : Math.abs(info.cents) <= 85 ? "Đúng cao độ" : info.cents < 0 ? "Thấp quá, hát cao lên" : "Cao quá, hát thấp xuống"}</small>
        </div>
        <div className="sf-score">
          <span className="ok">✅ {info.hits}/{info.total}</span>
          {info.bad > 0 && <span className="bad">⚠ {info.bad}</span>}
        </div>
        <p className="sf-msg">{info.message}</p>
      </div>

      <canvas ref={stripRef} className="sf-strip" style={{ width: "100%", height: STRIP_HEIGHT }} onPointerDown={tapStrip} aria-label="Bản nhạc của bè đang luyện" role="img" />

      {showKeys && (
        <div className="sf-keys" ref={keysRef} role="group" aria-label="Phím đàn ảo">
          <div className="sf-keys-in">
            {keys.filter((m) => !BLACK.has(m % 12)).map((m) => {
              const black = m % 12 !== 4 && m % 12 !== 11 && m < KEY_HI ? m + 1 : null;
              return (
                <div key={m} className="wk-wrap">
                  <button type="button" className={`wk ${hint === m ? "hint" : ""}`} onPointerDown={(e) => { e.preventDefault(); playKey(m); }} aria-label={solfegeNameOctave(m)}>
                    <span>{m % 12 === 0 ? solfegeNameOctave(m) : solfegeName(m)}</span>
                  </button>
                  {black != null && (
                    <button type="button" className={`bk ${hint === black ? "hint" : ""}`} onPointerDown={(e) => { e.preventDefault(); playKey(black); }} aria-label={solfegeNameOctave(black)} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
