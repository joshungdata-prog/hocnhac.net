"use client";
/**
 * Học trống (viết lại từ module drum V9 của web cũ): bộ trống tương tác, bản trống chạy và sáng nốt,
 * phát mẫu theo tempo, đếm vào, metronome, nhạc beat, lặp A–B và chế độ luyện tập có chấm điểm.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  beatTicks, buildTimeline, CountVoice, demoDrumXml, drumHits, drumTimeline, DRUM_KEYS, extractMxl, GM_DRUM, isZip, judgeDrumHit,
  PAD_OF, parseMusicXml, PPQ, tickToSeconds, Transport, type DrumHit, type DrumKey, type Score, type Timeline,
} from "@hocnhac/music-engine";
import TimelineView, { type TimelineSource } from "@/components/player/TimelineView";
import DrumKit, { KIT_COLORS, type DrumKitHandle, type KitColor } from "./DrumKit";
import { DrumSampler, KIT_STYLES, type KitStyle } from "./sampler";

export interface DrumConfig {
  xml?: string;
  beat?: string;
  bpm?: number | string;
  beat_offset?: number | string;
}

interface Engine {
  score: Score;
  tl: Timeline;
  drumTl: Timeline;
  hits: DrumHit[];
  ctx: AudioContext | null;
  sampler: DrumSampler | null;
  voice: CountVoice | null;
  metroBus: GainNode | null;
  transport: Transport | null;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function DrumStudio({ config, lessonTempo }: { config: DrumConfig; lessonTempo?: number }) {
  const eng = useRef<Engine | null>(null);
  const kit = useRef<DrumKitHandle>(null);
  const beatRef = useRef<HTMLAudioElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("Đang tải bản trống…");
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [baseBpm, setBaseBpm] = useState(90);
  const [scoreBpm, setScoreBpm] = useState(90);
  const [bpm, setBpm] = useState(90);
  const [metro, setMetro] = useState(true);
  const [countIn, setCountIn] = useState(true);
  const [beatOn, setBeatOn] = useState(!!config.beat);
  const [beatOk, setBeatOk] = useState(!!config.beat);
  const [practice, setPractice] = useState(false);
  const [showNames, setShowNames] = useState(false);
  const [color, setColor] = useState<KitColor>("red");
  const [style, setStyle] = useState<KitStyle>("basic");
  const [vol, setVol] = useState({ drum: 0.85, metro: 0.85, beat: 0.8 });
  const [showMixer, setShowMixer] = useState(false);
  const [loop, setLoop] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const [bar, setBar] = useState(1);
  const [stats, setStats] = useState({ ok: 0, wrong: 0, missed: 0 });
  const [feedback, setFeedback] = useState("Chạm vào trống hoặc gõ phím để thử tiếng.");
  const [calm, setCalm] = useState(false);
  const opt = useRef({ practice, metro });
  opt.current = { practice, metro };
  const done = useRef(new Set<number>());
  const missPtr = useRef(0);
  const visual = useRef<{ name: DrumKey; when: number }[]>([]);

  useEffect(() => setCalm(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false), []);

  // 1. Tải bản trống qua route có kiểm quyền; không có thì dùng bài mẫu nhịp rock.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let source = demoDrumXml();
      let demo = true;
      if (config.xml) {
        try {
          const res = await fetch(config.xml);
          if (!res.ok) throw new Error(res.status === 403 ? "Bạn chưa có quyền mở bản trống này." : `Không tải được bản trống (mã ${res.status}).`);
          const bytes = new Uint8Array(await res.arrayBuffer());
          source = isZip(bytes) ? extractMxl(bytes) : new TextDecoder().decode(bytes);
          demo = false;
        } catch (e) {
          if (!cancelled) setNote(`${e instanceof Error ? e.message : "Lỗi tải bản trống."} Đang dùng bài mẫu.`);
        }
      }
      try {
        const score = parseMusicXml(source);
        const tl = buildTimeline(score);
        const hits = drumHits(score, tl);
        if (!hits.length) throw new Error("Bản nhạc không có nốt trống (nốt không cao độ).");
        if (cancelled) return;
        eng.current = { score, tl, drumTl: drumTimeline(tl, hits), hits, ctx: null, sampler: null, voice: null, metroBus: null, transport: null };
        const xmlBpm = Math.round(tl.tempo[0]?.bpm || 90);
        // Bài mẫu chạy theo tempo của chính nó; bản trống của bài theo tempo giáo viên đặt (bpm), rồi tempo trong file.
        const start = clamp(Math.round((demo ? 0 : Number(config.bpm)) || xmlBpm || lessonTempo || 90), 40, 220);
        setScoreBpm(xmlBpm);
        setBaseBpm(start);
        setBpm(start);
        setTitle(score.title || (demo ? "Nhịp rock cơ bản" : "Bản trống"));
        if (demo && !config.xml) setNote("Bài này chưa gắn bản trống riêng, đang dùng bài mẫu nhịp rock 4 ô.");
        else if (!demo) setNote("");
        setReady(true);
      } catch (e) {
        if (!cancelled) setNote(e instanceof Error ? e.message : "Không đọc được bản trống.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [config.xml, config.bpm, lessonTempo]);

  const rate = bpm / scoreBpm;

  /** Âm thanh tạo ở lần chạm đầu tiên (trình duyệt cần thao tác người dùng). */
  const ensureAudio = useCallback(async () => {
    const e = eng.current;
    if (!e) return null;
    if (!e.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      e.ctx = new Ctx({ latencyHint: "interactive" });
      e.sampler = new DrumSampler(e.ctx);
      e.sampler.setStyle(style);
      e.sampler.setVolume(vol.drum);
      e.sampler.onScheduled = (name, when) => visual.current.push({ name, when });
      e.metroBus = e.ctx.createGain();
      e.metroBus.gain.value = vol.metro;
      e.metroBus.connect(e.ctx.destination);
      e.voice = new CountVoice(e.ctx, "/audio/count-voice/");
      await Promise.all([e.sampler.load(), e.voice.load().catch(() => undefined)]);
    }
    await e.ctx.resume();
    return e;
  }, [style, vol.drum, vol.metro]);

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
      e.transport = new Transport(e.ctx, e.drumTl, {
        instrument: e.sampler,
        beats: beatTicks(e.score, e.tl),
        metronome: opt.current.metro,
        clickOutput: e.metroBus ?? undefined,
        tracks,
        rate,
        countIn: countPlan(),
        muted: () => opt.current.practice,
        onEnded: () => setPlaying(false),
      });
    }
    return e.transport;
  }, [ensureAudio, config.beat, config.beat_offset, rate, countPlan]);

  // Đồng bộ tùy chọn vào transport.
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
    e?.sampler?.setVolume(vol.drum);
    if (e?.metroBus && e.ctx) e.metroBus.gain.setTargetAtTime(vol.metro, e.ctx.currentTime, 0.02);
    if (beatRef.current) beatRef.current.volume = vol.beat;
  }, [vol]);
  useEffect(() => {
    eng.current?.sampler?.setStyle(style);
  }, [style]);
  useEffect(() => {
    if (beatRef.current) beatRef.current.muted = !beatOn;
  }, [beatOn]);
  // File beat lỗi (có thể lỗi trước khi trang sẵn sàng): ẩn lựa chọn beat.
  useEffect(() => {
    const a = beatRef.current;
    if (!a) return;
    const bad = () => setBeatOk(false);
    if (a.error) bad();
    a.addEventListener("error", bad);
    return () => a.removeEventListener("error", bad);
  }, []);

  const resetScore = () => {
    done.current.clear();
    missPtr.current = 0;
    setStats({ ok: 0, wrong: 0, missed: 0 });
  };

  const togglePlay = useCallback(async () => {
    const t = await ensureTransport();
    if (!t) return;
    if (t.state === "playing") {
      t.pause();
      setPlaying(false);
    } else {
      if (t.state === "stopped" || t.currentTick() <= (loop.a ?? 0)) resetScore();
      missPtr.current = Math.max(0, eng.current!.hits.findIndex((h) => h.playTick >= t.currentTick()));
      t.play();
      setPlaying(true);
      setFeedback(opt.current.practice ? "🎯 Luyện tập: đánh theo bản nhạc, trống mẫu tắt tiếng." : "Đang phát mẫu.");
    }
  }, [ensureTransport, loop.a]);

  const restart = useCallback(async () => {
    const t = await ensureTransport();
    if (!t) return;
    resetScore();
    missPtr.current = 0;
    const start = loop.a ?? 0;
    if (t.state === "playing") t.play(start);
    else t.seek(start);
  }, [ensureTransport, loop.a]);

  // Ô nhịp chứa một tick (theo thứ tự phát).
  const occAt = useCallback((tick: number) => {
    const occ = eng.current?.tl.occurrences ?? [];
    let i = occ.findIndex((o) => tick < o.playTick + o.durationTicks);
    if (i < 0) i = occ.length - 1;
    return i;
  }, []);

  const stepBar = useCallback(async (dir: -1 | 1) => {
    const t = await ensureTransport();
    const e = eng.current;
    if (!t || !e) return;
    const i = occAt(t.currentTick());
    const occ = e.tl.occurrences[clamp(i + dir, 0, e.tl.occurrences.length - 1)];
    t.seek(occ.playTick);
    missPtr.current = Math.max(0, e.hits.findIndex((h) => h.playTick >= occ.playTick));
  }, [ensureTransport, occAt]);

  const setPoint = useCallback(async (which: "a" | "b") => {
    const t = await ensureTransport();
    const e = eng.current;
    if (!t || !e) return;
    if ((which === "a" && loop.a !== null) || (which === "b" && loop.b !== null)) {
      // Bấm lại thì bỏ vòng lặp.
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

  /** Người học gõ một tiếng (chạm, bàn phím hoặc trống điện MIDI). */
  const hit = useCallback(async (inst: DrumKey, velocity = 96) => {
    const e = await ensureAudio();
    if (!e?.sampler) return;
    e.sampler.play(inst, velocity);
    kit.current?.flash(PAD_OF[inst], velocity > 84);
    const t = e.transport;
    if (opt.current.practice && t?.state === "playing") {
      const tick = t.currentTick();
      const i = judgeDrumHit(e.tl, e.hits, done.current, inst, tick, t.getRate());
      if (i >= 0) {
        done.current.add(i);
        setStats((s) => ({ ...s, ok: s.ok + 1 }));
        setFeedback("✓ Đúng");
      } else {
        setStats((s) => ({ ...s, wrong: s.wrong + 1 }));
        setFeedback("Sai tiếng hoặc lệch nhịp");
      }
    }
  }, [ensureAudio]);

  // Bàn phím máy tính (A S D F G H J K L, Q W E) và trống điện qua Web MIDI.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement | null;
      if (ev.repeat || el?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (ev.code === "Space" && rootRef.current?.matches(":hover, :focus-within")) {
        ev.preventDefault();
        void togglePlay();
        return;
      }
      const inst = DRUM_KEYS[ev.code];
      if (!inst || !rootRef.current?.matches(":hover, :focus-within")) return;
      ev.preventDefault();
      void hit(inst);
    };
    window.addEventListener("keydown", onKey);
    let off: (() => void)[] = [];
    let alive = true;
    navigator.requestMIDIAccess?.().then((access) => {
      if (!alive) return;
      for (const input of access.inputs.values()) {
        const cb = (e: MIDIMessageEvent) => {
          if (!e.data) return;
          const [status, n, vel] = e.data;
          if ((status & 0xf0) === 0x90 && vel > 0 && GM_DRUM[n]) void hit(GM_DRUM[n], vel);
        };
        input.addEventListener("midimessage", cb);
        off.push(() => input.removeEventListener("midimessage", cb));
      }
    }).catch(() => undefined);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
      off.forEach((f) => f());
      off = [];
    };
  }, [hit, togglePlay]);

  // Khung hình: sáng mặt trống đúng lúc vang, gợi ý tiếng sắp đánh, đếm nốt bỏ lỡ, vị trí ô nhịp.
  useEffect(() => {
    let raf = 0;
    let lastBar = -1;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const e = eng.current;
      if (!e) return;
      const t = e.transport;
      if (e.ctx) {
        const now = e.ctx.currentTime;
        const due = visual.current.filter((v) => v.when <= now);
        if (due.length) {
          visual.current = visual.current.filter((v) => v.when > now);
          for (const v of due) if (now - v.when < 0.2) kit.current?.flash(PAD_OF[v.name], true);
        }
      }
      const tick = t?.currentTick() ?? 0;
      const b = occAt(tick);
      if (b !== lastBar) {
        lastBar = b;
        setBar(b + 1);
      }
      if (t?.state === "playing" && opt.current.practice) {
        const rateNow = t.getRate();
        const nowSec = tickToSeconds(e.tl, tick, rateNow);
        // Gợi ý: mặt trống sắp phải đánh trong 0,35 giây tới.
        const next = new Set<DrumKey>();
        for (let i = missPtr.current; i < e.hits.length; i++) {
          const dt = tickToSeconds(e.tl, e.hits[i].playTick, rateNow) - nowSec;
          if (dt > 0.35) break;
          if (dt > -0.05 && !done.current.has(i)) next.add(PAD_OF[e.hits[i].inst]);
        }
        kit.current?.setNext([...next]);
        // Nốt đã qua quá 0,16 giây mà chưa đánh: bỏ lỡ.
        let missed = 0;
        while (missPtr.current < e.hits.length && tickToSeconds(e.tl, e.hits[missPtr.current].playTick, rateNow) < nowSec - 0.16) {
          if (!done.current.has(missPtr.current)) missed++;
          missPtr.current++;
        }
        if (missed) setStats((s) => ({ ...s, missed: s.missed + missed }));
      } else kit.current?.setNext([]);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [occAt]);

  useEffect(() => () => {
    const e = eng.current;
    e?.transport?.dispose();
    e?.sampler?.stopAll();
    void e?.ctx?.close().catch(() => undefined);
  }, []);

  const source = useCallback((): TimelineSource | null => {
    const e = eng.current;
    if (!e) return null;
    return { score: e.score, tl: e.tl, tick: () => e.transport?.currentTick() ?? 0 };
  }, []);
  const onSeek = useCallback(async (tick: number) => {
    const t = await ensureTransport();
    t?.seek(tick);
    const e = eng.current;
    if (e) missPtr.current = Math.max(0, e.hits.findIndex((h) => h.playTick >= tick));
  }, [ensureTransport]);

  const togglePractice = async () => {
    const t = await ensureTransport();
    t?.stop();
    setPlaying(false);
    resetScore();
    setPractice((p) => {
      setFeedback(!p ? "🎯 Bấm Phát: sau 2 ô đếm, đánh theo bản nhạc. Mặt trống sáng vàng là tiếng sắp phải đánh." : "Đã tắt luyện tập.");
      return !p;
    });
  };

  const fullscreen = () => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  const total = eng.current?.hits.length ?? 0;
  const bars = eng.current?.tl.occurrences.length ?? 0;
  const pxPerSecond = useMemo(() => 150, []);

  return (
    <div className="drum-studio" ref={rootRef}>
      <div className="dr-head">
        <h3>🥁 {title || "Học trống"}</h3>
        <span className="muted small">{ready ? `${total} tiếng gõ · ${bars} ô nhịp` : note}</span>
      </div>
      {note && ready && <p className="sf-note muted">{note}</p>}

      <div className="dr-toolbar">
        <button type="button" className="primary" onClick={togglePlay} disabled={!ready}>{playing ? "⏸ Tạm dừng" : "▶ Phát"}</button>
        <button type="button" onClick={restart} disabled={!ready}>↺ Từ đầu</button>
        <button type="button" onClick={() => stepBar(-1)} disabled={!ready} aria-label="Lùi một ô nhịp">◀ Ô trước</button>
        <button type="button" onClick={() => stepBar(1)} disabled={!ready} aria-label="Tiến một ô nhịp">Ô sau ▶</button>
        <span className="dr-ab">
          <button type="button" className={loop.a !== null ? "on" : ""} onClick={() => setPoint("a")} disabled={!ready} title="Đặt điểm A (bấm lại để bỏ lặp)">A</button>
          <button type="button" className={loop.b !== null ? "on" : ""} onClick={() => setPoint("b")} disabled={!ready} title="Đặt điểm B để lặp A–B">B</button>
        </span>
        <button type="button" className={practice ? "on" : ""} onClick={togglePractice} disabled={!ready} aria-pressed={practice}>🎯 {practice ? "Đang luyện" : "Luyện tập"}</button>
        <button type="button" onClick={fullscreen} aria-label="Toàn màn hình">⛶</button>
      </div>
      <div className="dr-options">
        <label className="dr-tempo">Tempo <input type="range" min={40} max={220} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} /> <b>{bpm} BPM</b></label>
        {bpm !== baseBpm && <button type="button" className="dr-link" onClick={() => setBpm(baseBpm)}>Tempo gốc ({baseBpm})</button>}
        <label className="dr-check"><input type="checkbox" checked={metro} onChange={(e) => setMetro(e.target.checked)} /> Metronome</label>
        <label className="dr-check"><input type="checkbox" checked={countIn} onChange={(e) => setCountIn(e.target.checked)} /> Đếm vào 2 ô</label>
        {beatOk && <label className="dr-check"><input type="checkbox" checked={beatOn} onChange={(e) => setBeatOn(e.target.checked)} /> Nhạc beat</label>}
        <label className="dr-check"><input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} /> Tên trống</label>
        <button type="button" className={`dr-link ${showMixer ? "on" : ""}`} onClick={() => setShowMixer((v) => !v)} aria-expanded={showMixer}>🎚 Âm lượng</button>
      </div>
      {showMixer && (
        <div className="dr-mixer">
          {([["drum", "Tiếng trống"], ["metro", "Metronome"], ...(beatOk ? [["beat", "Nhạc beat"]] : [])] as [keyof typeof vol, string][]).map(([k, label]) => (
            <label key={k}>{label} <input type="range" min={0} max={1} step={0.05} value={vol[k]} onChange={(e) => setVol((v) => ({ ...v, [k]: Number(e.target.value) }))} /> <b>{Math.round(vol[k] * 100)}%</b></label>
          ))}
        </div>
      )}

      <div className="dr-kit-wrap">
        <DrumKit ref={kit} color={color} showNames={showNames} onHit={(k) => void hit(k)} />
        <div className="dr-kit-side">
          <div className="dr-swatches" role="radiogroup" aria-label="Màu trống">
            {KIT_COLORS.map((c) => (
              <button key={c.key} type="button" role="radio" aria-checked={color === c.key} aria-label={c.label} title={c.label} className={color === c.key ? "on" : ""} style={{ background: c.shell }} onClick={() => setColor(c.key)} />
            ))}
          </div>
          <div className="dr-styles" role="radiogroup" aria-label="Phong cách tiếng trống">
            {KIT_STYLES.map((s) => (
              <button key={s.key} type="button" role="radio" aria-checked={style === s.key} className={style === s.key ? "on" : ""} onClick={() => setStyle(s.key)}>{s.label}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="dr-status" aria-live="polite">
        <span>Ô {bar}/{bars || 1}</span>
        {practice && <span className="ok">✓ Đúng {stats.ok}</span>}
        {practice && <span className="bad">✗ Sai {stats.wrong}</span>}
        {practice && <span className="miss">○ Bỏ lỡ {stats.missed}</span>}
        <span className="dr-feedback">{feedback}</span>
      </div>
      {ready && <div className="dr-score"><TimelineView source={source} pxPerSecond={pxPerSecond} calm={calm} onSeek={(t) => void onSeek(t)} kind="staff" /></div>}
      <p className="muted small dr-hint">Gõ phím <kbd>A</kbd> bass · <kbd>S</kbd> snare · <kbd>D</kbd> hi-hat · <kbd>F</kbd> <kbd>G</kbd> tom · <kbd>H</kbd> tom sàn · <kbd>J</kbd> crash · <kbd>K</kbd> ride, hoặc chạm vào trống. Trống điện cắm qua MIDI cũng dùng được.</p>
      {config.beat && <audio ref={beatRef} src={config.beat} preload="auto" />}
    </div>
  );
}
