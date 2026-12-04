/**
 * Band Studio: đọc hợp âm và bè từ MusicXML, dựng dòng thời gian theo ô nhịp hoặc theo cấu trúc bài
 * (Intro, Verse, Chorus…), rồi sinh sự kiện trống, bass, hợp âm đệm và bè.
 * Port từ phần CORE của lesson-modules/band/index.js (V10.1); có test so khớp kết quả với file cũ.
 */

const NOTE_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
export const KIND_IV: Record<string, number[]> = {
  major: [0, 4, 7], minor: [0, 3, 7], dominant: [0, 4, 7, 10], "major-seventh": [0, 4, 7, 11], "minor-seventh": [0, 3, 7, 10], diminished: [0, 3, 6],
  "diminished-seventh": [0, 3, 6, 9], "half-diminished": [0, 3, 6, 10], augmented: [0, 4, 8], "suspended-fourth": [0, 5, 7], "suspended-second": [0, 2, 7],
  "major-sixth": [0, 4, 7, 9], "minor-sixth": [0, 3, 7, 9],
};
const KIND_SUF: Record<string, string> = {
  major: "", minor: "m", dominant: "7", "major-seventh": "maj7", "minor-seventh": "m7", diminished: "dim", "diminished-seventh": "dim7", "half-diminished": "m7b5",
  augmented: "aug", "suspended-fourth": "sus4", "suspended-second": "sus2", "major-sixth": "6", "minor-sixth": "m6",
};
const SUF_KIND: Record<string, string> = {
  "": "major", m: "minor", min: "minor", "7": "dominant", maj7: "major-seventh", M7: "major-seventh", maj: "major", m7: "minor-seventh", min7: "minor-seventh",
  dim: "diminished", dim7: "diminished-seventh", m7b5: "half-diminished", aug: "augmented", "+": "augmented", sus4: "suspended-fourth", sus: "suspended-fourth",
  sus2: "suspended-second", "6": "major-sixth", m6: "minor-sixth",
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const acc = (s: string | undefined) => (s === "#" || s === "♯" ? 1 : s === "b" || s === "♭" ? -1 : 0);
export const mod12 = (n: number) => ((n % 12) + 12) % 12;

export interface Chord {
  /** Vị trí trong ô (phách đen). */
  q: number;
  pc: number;
  kind: string;
  bassPc: number | null;
}

export function kindNorm(k0: string): string {
  const k = String(k0 || "major").trim();
  if (KIND_IV[k]) return k;
  if (/^minor-(seventh|ninth|11th|13th)/.test(k)) return "minor-seventh";
  if (/^minor/.test(k)) return "minor";
  if (/^major-(seventh|ninth|11th|13th)/.test(k)) return "major-seventh";
  if (/^(dominant|ninth|11th|13th)/.test(k)) return "dominant";
  if (/diminished/.test(k)) return "diminished";
  if (/augmented/.test(k)) return "augmented";
  if (/suspended/.test(k)) return "suspended-fourth";
  if (/sixth/.test(k)) return "major-sixth";
  return "major";
}

export function parseChordSymbol(tok: string): { pc: number; kind: string; bassPc: number | null } | null {
  const m = /^([A-G])([#b♯♭]?)(maj7|M7|maj|m7b5|min7|m7|min|m6|m|dim7|dim|aug|\+|sus4|sus2|sus|7|6)?(?:\/([A-G])([#b♯♭]?))?$/.exec(tok);
  if (!m) return null;
  return { pc: mod12(NOTE_PC[m[1]] + acc(m[2])), kind: SUF_KIND[m[3] || ""] || "major", bassPc: m[4] ? mod12(NOTE_PC[m[4]] + acc(m[5])) : null };
}

export interface ProgChord {
  pc: number;
  kind: string;
  bassPc: number | null;
  /** Vị trí trong ô, tính theo phần của ô (0…1). */
  f: number;
}

/** "C G Am F" → mỗi từ là một ô nhịp; "G.D" là hai hợp âm trong một ô. */
export function parseProgression(text: string): { bars: ProgChord[][]; bad: string[] } {
  const bars: ProgChord[][] = [], bad: string[] = [];
  String(text || "").split(/[\s,|]+/).filter(Boolean).forEach((tok) => {
    const parts = tok.split(".").filter(Boolean).map(parseChordSymbol);
    if (!parts.length || parts.some((p) => !p)) {
      bad.push(tok);
      return;
    }
    bars.push(parts.map((p, i) => ({ pc: p!.pc, kind: p!.kind, bassPc: p!.bassPc, f: i / parts.length })));
  });
  return { bars, bad };
}

export function flatPreferred(fifths: number, shift: number): boolean {
  return mod12((fifths || 0) + shift * 7 + 5) - 5 < 0;
}

export function chordLabel(c: { pc: number; kind: string; bassPc: number | null }, shift: number, flat: boolean): string {
  const n = flat ? FLAT_NAMES : SHARP_NAMES;
  return n[mod12(c.pc + shift)] + (KIND_SUF[c.kind] || "") + (c.bassPc != null && c.bassPc !== c.pc ? "/" + n[mod12(c.bassPc + shift)] : "");
}

export type PartKind = "perc" | "brass" | "bass" | "strings" | "flute" | "voice" | "piano";
export function partKind(name: string): PartKind {
  const n = String(name || "");
  if (/drum|perc|trống/i.test(n)) return "perc";
  if (/trumpet|trombone|horn|tuba|cornet|brass|kèn|bugle|euphonium|sax/i.test(n)) return "brass";
  if (/bass/i.test(n)) return "bass";
  if (/violin|viola|cello|string/i.test(n)) return "strings";
  if (/flute|clarinet|oboe|recorder|sáo/i.test(n)) return "flute";
  if (/voice|vocal|choir|soprano|alto|tenor|giọng|hát|melody/i.test(n)) return "voice";
  return "piano";
}

export interface BandMeasure {
  n: string;
  qStart: number;
  qLen: number;
  beats: number;
  beatType: number;
  chords: Chord[];
}
export interface BandNote {
  /** Chỉ số ô. */
  m: number;
  q: number;
  d: number;
  midi: number;
}
export interface BandPart {
  id: string;
  name: string;
  kind: PartKind;
  count: number;
}
export interface BandScore {
  title: string;
  parts: BandPart[];
  notes: Record<string, BandNote[]>;
  measures: BandMeasure[];
  bpm: number;
  bpmGuess?: boolean;
  fifths: number;
  mode: "major" | "minor";
  beats: number;
  beatType: number;
  hasChords: boolean;
  totalQ: number;
  blank?: boolean;
}

type El = Element;
const kids = (el: El) => Array.from(el.childNodes).filter((n) => n.nodeType === 1) as El[];
const tx = (el: El | Document, tag: string) => {
  const e = el.getElementsByTagName(tag)[0];
  return e ? (e.textContent ?? "").trim() : "";
};

/** Đọc bản nhạc cho Band Studio (parseScore của bản cũ). */
export function parseBandScore(doc: Document): BandScore {
  const root = doc.documentElement;
  const parts = Array.from(doc.getElementsByTagName("part")).filter((p) => p.parentNode === root);
  if (!parts.length) throw new Error("MusicXML không có phần <part>.");
  const names: Record<string, string> = {};
  for (const sp of Array.from(doc.getElementsByTagName("score-part"))) {
    const n = sp.getElementsByTagName("part-name")[0];
    names[sp.getAttribute("id") ?? ""] = ((n && n.textContent) || "").trim();
  }
  const S: BandScore = { title: tx(doc, "work-title") || tx(doc, "movement-title") || "", parts: [], measures: [], notes: {}, bpm: 0, fifths: 0, mode: "major", beats: 4, beatType: 4, hasChords: false, totalQ: 0 };
  let keySet = false, timeSet = false;
  parts.forEach((p, pi) => {
    const id = p.getAttribute("id") || `P${pi + 1}`;
    const info: BandPart = { id, name: names[id] || `Bè ${pi + 1}`, kind: partKind(names[id]), count: 0 };
    S.parts.push(info);
    const notes: BandNote[] = (S.notes[id] = []);
    let div = 1, beats = S.beats, bt = S.beatType, qStart = 0;
    const open = new Map<number, BandNote>();
    kids(p).filter((e) => e.tagName === "measure").forEach((m, mi) => {
      const rec: BandMeasure | undefined = pi === 0 ? { n: m.getAttribute("number") || String(mi + 1), qStart, qLen: 0, beats, beatType: bt, chords: [] } : S.measures[mi];
      if (!rec) return;
      let pos = 0, max = 0, last = 0;
      for (const el of kids(m)) {
        const tag = el.tagName;
        if (tag === "attributes") {
          const dv = Number(tx(el, "divisions"));
          if (dv) div = dv;
          if (el.getElementsByTagName("time")[0]) {
            const b = Number(tx(el, "beats")), t = Number(tx(el, "beat-type"));
            if (b && t) {
              beats = b;
              bt = t;
              if (pi === 0) {
                rec.beats = b;
                rec.beatType = t;
                if (!timeSet) {
                  S.beats = b;
                  S.beatType = t;
                  timeSet = true;
                }
              }
            }
          }
          if (pi === 0 && !keySet && el.getElementsByTagName("key")[0]) {
            S.fifths = Number(tx(el, "fifths")) || 0;
            S.mode = tx(el, "mode") === "minor" ? "minor" : "major";
            keySet = true;
          }
        } else if (tag === "direction" || tag === "sound") {
          if (pi === 0 && !S.bpm) {
            const sn = tag === "sound" ? el : el.getElementsByTagName("sound")[0];
            const t = sn && Number(sn.getAttribute("tempo"));
            if (t) S.bpm = t;
            else {
              const pm = Number(tx(el, "per-minute"));
              if (pm) {
                const u = tx(el, "beat-unit");
                const dot = el.getElementsByTagName("beat-unit-dot").length > 0;
                S.bpm = pm * (u === "half" ? 2 : u === "eighth" ? 0.5 : 1) * (dot ? 1.5 : 1);
              }
            }
          }
        } else if (tag === "harmony") {
          if (pi === 0) {
            const rs = tx(el, "root-step");
            if (rs) {
              const bs = tx(el, "bass-step");
              rec.chords.push({ q: pos / div, pc: mod12(NOTE_PC[rs] + (Number(tx(el, "root-alter")) || 0)), kind: kindNorm(tx(el, "kind")), bassPc: bs ? mod12(NOTE_PC[bs] + (Number(tx(el, "bass-alter")) || 0)) : null });
              S.hasChords = true;
            }
          }
        } else if (tag === "backup") pos -= Number(tx(el, "duration")) || 0;
        else if (tag === "forward") {
          pos += Number(tx(el, "duration")) || 0;
          max = Math.max(max, pos);
        } else if (tag === "note") {
          const grace = !!el.getElementsByTagName("grace")[0], isChord = !!el.getElementsByTagName("chord")[0], rest = !!el.getElementsByTagName("rest")[0];
          const dur = Number(tx(el, "duration")) || 0, start = isChord ? last : pos;
          if (!grace && !rest) {
            const pe = el.getElementsByTagName("pitch")[0];
            if (pe) {
              const midi = 12 * (Number(tx(pe, "octave")) + 1) + NOTE_PC[tx(pe, "step")] + (Number(tx(pe, "alter")) || 0);
              const ties = Array.from(el.getElementsByTagName("tie")).map((t) => t.getAttribute("type"));
              const prev = open.get(midi);
              if (ties.includes("stop") && prev) {
                prev.d += dur / div;
                if (!ties.includes("start")) open.delete(midi);
              } else {
                const n: BandNote = { m: mi, q: rec.qStart + start / div, d: dur / div, midi };
                notes.push(n);
                info.count++;
                if (ties.includes("start")) open.set(midi, n);
              }
            }
          }
          if (!isChord && !grace) {
            last = pos;
            pos += dur;
            max = Math.max(max, pos);
          }
        }
      }
      if (pi === 0) {
        const nominal = (rec.beats * 4) / rec.beatType, actual = max / div;
        rec.qLen = mi === 0 && actual > 0 && actual < nominal - 1e-6 ? actual : nominal;
        S.measures.push(rec);
        qStart += rec.qLen;
      }
    });
  });
  S.bpmGuess = !S.bpm;
  if (!S.bpm) S.bpm = 90;
  S.totalQ = S.measures.reduce((a, m) => a + m.qLen, 0);
  return S;
}

/** Bản trống rỗng khi bài chưa có MusicXML (vẫn tự tạo backing được). */
export function blankBandScore(tempo?: number): BandScore {
  return { title: "", parts: [], notes: {}, measures: [{ n: "1", qStart: 0, qLen: 4, beats: 4, beatType: 4, chords: [] }], bpm: Number(tempo) || 90, fifths: 0, mode: "major", beats: 4, beatType: 4, hasChords: false, totalQ: 4, blank: true };
}

/** Vòng hợp âm mặc định theo giọng: I V vi IV (trưởng) hoặc i VI III VII (thứ). */
export function defaultProgression(S: Pick<BandScore, "fifths" | "mode">): string {
  const tonic = mod12((S.fifths || 0) * 7 + (S.mode === "minor" ? 9 : 0)), n = (S.fifths || 0) < 0 ? FLAT_NAMES : SHARP_NAMES, nm = (i: number) => n[mod12(tonic + i)];
  return S.mode === "minor" ? [nm(0) + "m", nm(8), nm(3), nm(10)].join(" ") : [nm(0), nm(7), nm(9) + "m", nm(5)].join(" ");
}

export type SectionType = "intro" | "verse" | "prechorus" | "chorus" | "interlude" | "bridge" | "outro" | "song";
export const SECTIONS: Record<SectionType, { label: string; drums: number }> = {
  intro: { label: "Intro", drums: 1 }, verse: { label: "Verse", drums: 2 }, prechorus: { label: "Pre-chorus", drums: 2 }, chorus: { label: "Chorus", drums: 3 },
  interlude: { label: "Interlude", drums: 2 }, bridge: { label: "Bridge", drums: 2 }, outro: { label: "Outro", drums: 1 }, song: { label: "Bản nhạc", drums: 2 },
};

export interface Section {
  type: SectionType;
  bars: number;
  /** Hợp âm lấy từ vòng hợp âm hay từ bản nhạc. */
  src: "prog" | "score";
  from: number;
  prog: string;
  /** Mức trống 0…3, null = theo loại đoạn. */
  drums: number | null;
  bass: boolean;
  comp: boolean;
}

export interface Bar {
  idx: number;
  sec: number;
  type: SectionType;
  /** Ô gốc trong bản nhạc, null nếu ô tự tạo. */
  src: number | null;
  qStart: number;
  qLen: number;
  beats: number;
  beatType: number;
  chords: Chord[];
  drums: number;
  bass: boolean;
  comp: boolean;
  first?: boolean;
  lastInSec?: boolean;
  final?: boolean;
}

export type BandStyle = "pop" | "ballad" | "rock" | "bossa" | "march";
export type CompMode = "auto" | "pad" | "strum" | "arp" | "off";

export interface BandConfig {
  mode: "score" | "arrange";
  startBar?: number;
  endBar?: number;
  sections: Section[];
  prog: string;
  bpm: number;
  shift: number;
  style: BandStyle;
  comp: CompMode;
  ending: boolean;
}

/** Các mẫu cấu trúc có sẵn: đệm hát cơ bản, thánh ca, band đầy đủ. */
export function sectionPresets(name: "basic" | "hymn" | "band", S: BandScore): Section[] {
  const n = S.measures.length;
  const P = (type: SectionType, bars: number, x: Partial<Section> = {}): Section => ({ type, bars, src: "prog", from: 1, prog: "", drums: null, bass: true, comp: true, ...x });
  const song = (type: SectionType, x: Partial<Section> = {}): Section => ({ type, bars: n, src: "score", from: 1, prog: "", drums: null, bass: true, comp: true, ...x });
  if (S.blank) return [P("intro", 4), P("verse", 8), P("chorus", 8), P("outro", 4)];
  if (name === "hymn") return [P("intro", 2, { drums: 0 }), song("verse", { drums: 1 }), P("outro", 2, { drums: 0 })];
  if (name === "band") return [P("intro", 4, { drums: 1 }), song("verse"), P("interlude", 4), song("chorus", { drums: 3 }), P("outro", 4, { drums: 1 })];
  return [P("intro", 4), song("verse"), P("outro", 4)];
}

/** Dựng dòng ô nhịp sẽ phát (buildBars của bản cũ). */
export function buildBars(S: BandScore, cfg: Pick<BandConfig, "mode" | "startBar" | "endBar" | "sections" | "prog">): Bar[] {
  const prog = parseProgression(cfg.prog || defaultProgression(S)).bars;
  const fallbackProg = prog.length ? prog : parseProgression(defaultProgression(S)).bars;
  const bars: Bar[] = [], tb = S.beats, tt = S.beatType, barQ = (tb * 4) / tt;
  let q = 0;
  let carry: Chord | null = null;
  const firstM = S.measures.find((m) => m.chords.length);
  const lead = firstM ? firstM.chords[0] : null; // ô đầu chưa có hợp âm: mượn hợp âm đầu tiên của bài
  const push = (o: Omit<Bar, "idx" | "qStart">) => {
    const b = { ...o, idx: bars.length, qStart: q } as Bar;
    q += b.qLen;
    bars.push(b);
    return b;
  };
  const chordsOf = (M: BandMeasure | undefined, pi: number): Chord[] => {
    if (M && M.chords.length) {
      carry = M.chords[M.chords.length - 1];
      return M.chords;
    }
    if (M && !carry && lead && S.hasChords) carry = lead;
    if (M && carry) return [{ q: 0, pc: carry.pc, kind: carry.kind, bassPc: carry.bassPc }];
    const g = fallbackProg[pi % fallbackProg.length];
    return g.map((c) => ({ q: c.f * (M ? M.qLen : barQ), pc: c.pc, kind: c.kind, bassPc: c.bassPc }));
  };
  if (cfg.mode === "arrange") {
    cfg.sections.forEach((s, si) => {
      const def = SECTIONS[s.type] || SECTIONS.verse;
      const n = clamp(Math.floor(s.bars) || 0, 0, 64);
      let pb = parseProgression(s.prog || "").bars;
      if (!pb.length) pb = fallbackProg;
      for (let i = 0; i < n; i++) {
        const m = s.src === "score" ? Math.max(1, s.from | 0) - 1 + i : -1;
        if (m >= 0 && m < S.measures.length) {
          const M = S.measures[m];
          push({ sec: si, type: s.type, src: m, qLen: M.qLen, beats: M.beats, beatType: M.beatType, chords: chordsOf(M, i), drums: s.drums == null ? def.drums : s.drums, bass: s.bass !== false, comp: s.comp !== false });
        } else {
          const g = pb[i % pb.length];
          push({ sec: si, type: s.type, src: null, qLen: barQ, beats: tb, beatType: tt, chords: g.map((c) => ({ q: c.f * barQ, pc: c.pc, kind: c.kind, bassPc: c.bassPc })), drums: s.drums == null ? def.drums : s.drums, bass: s.bass !== false, comp: s.comp !== false });
        }
      }
    });
  } else {
    const a = clamp((cfg.startBar ?? 0) | 0 || 1, 1, S.measures.length) - 1;
    const b = cfg.endBar ? clamp(cfg.endBar | 0, a + 1, S.measures.length) : S.measures.length;
    for (let m = 0; m < a; m++) chordsOf(S.measures[m], m); // nạp hợp âm đang vang
    for (let m = a; m < b; m++) {
      const M = S.measures[m];
      push({ sec: 0, type: "song", src: m, qLen: M.qLen, beats: M.beats, beatType: M.beatType, chords: chordsOf(M, m), drums: 2, bass: true, comp: true });
    }
  }
  bars.forEach((b, i) => {
    const p = bars[i - 1], n = bars[i + 1];
    b.first = !p || p.sec !== b.sec;
    b.lastInSec = !n || n.sec !== b.sec;
    b.final = !n;
  });
  return bars;
}

export interface DrumHitEv {
  q: number;
  /** k bass, s snare, x rim, h hi-hat, o hi-hat mở, c crash, t tom. */
  k: string;
  v: number;
  f?: number;
}

export function drumPattern(style: string, beats: number, beatType: number, level: number): DrumHitEv[] {
  const qLen = (beats * 4) / beatType, comp = beatType === 8 && beats % 3 === 0, H: DrumHitEv[] = [];
  const add = (q: number, k: string, v: number) => {
    if (q < qLen - 1e-6) H.push({ q, k, v });
  };
  const eighths = (v: number) => {
    for (let q = 0; q < qLen - 1e-6; q += 0.5) add(q, "h", q % 1 === 0 ? v : v * 0.6);
  };
  if (level <= 0) return H;
  if (level === 1) {
    add(0, "k", 0.7);
    for (let q = 0; q < qLen - 1e-6; q += comp ? 1.5 : 1) add(q, "h", 0.25);
    return H;
  }
  if (comp) {
    add(0, "k", 0.95);
    add(1.5, "s", 0.7);
    for (let q = 0; q < qLen - 1e-6; q += 0.5) add(q, "h", q % 1.5 === 0 ? 0.35 : 0.22);
  } else if (Math.abs(qLen - 3) < 1e-6) {
    add(0, "k", 0.95);
    add(1, "x", 0.55);
    add(2, "x", 0.55);
    eighths(0.3);
    if (level >= 3) {
      add(1, "s", 0.5);
      add(2, "s", 0.5);
    }
  } else if (Math.abs(qLen - 2) < 1e-6) {
    add(0, "k", 0.95);
    add(1, "s", 0.7);
    eighths(0.3);
    if (level >= 3) add(1.5, "k", 0.6);
  } else if (Math.abs(qLen - 4) > 1e-6) {
    add(0, "k", 0.95);
    if (qLen >= 2) add(qLen / 2, "s", 0.7);
    eighths(0.3);
  } else {
    switch (style) {
      case "ballad":
        add(0, "k", 0.9); add(2, "k", 0.75); add(1, "x", 0.5); add(3, "x", 0.5); eighths(0.24);
        break;
      case "rock":
        add(0, "k", 1); add(2, "k", 0.9); add(2.5, "k", 0.7); add(1, "s", 0.9); add(3, "s", 0.9); eighths(0.38);
        if (level >= 3) add(3.5, "o", 0.35);
        break;
      case "bossa":
        add(0, "k", 0.85); add(1.5, "k", 0.7); add(2, "k", 0.85); add(3.5, "k", 0.7); add(0, "x", 0.5); add(1.5, "x", 0.5); add(3, "x", 0.5); eighths(0.2);
        break;
      case "march":
        add(0, "k", 0.9); add(2, "k", 0.9); add(1, "s", 0.7); add(1.5, "s", 0.5); add(3, "s", 0.7); add(3.5, "s", 0.5);
        for (let q = 0; q < 4; q++) add(q, "h", 0.3);
        break;
      default:
        add(0, "k", 0.95); add(1.5, "k", 0.7); add(2, "k", 0.85); add(1, "s", 0.8); add(3, "s", 0.8); eighths(0.33);
    }
  }
  return level === 2 ? H.filter((h) => !(h.k === "h" && h.q % 1 !== 0) && h.k !== "o") : H;
}

function fillHits(qLen: number, level: number): DrumHitEv[] {
  const b = qLen - 1;
  let h: DrumHitEv[] = [0, 0.25, 0.5, 0.75].map((o, i) => ({ q: b + o, k: "s", v: 0.5 + 0.13 * i }));
  if (level >= 3) h = [{ q: b, k: "s", v: 0.6 }, { q: b + 0.25, k: "s", v: 0.6 }, { q: b + 0.5, k: "t", v: 0.8, f: 190 }, { q: b + 0.75, k: "t", v: 0.85, f: 150 }, { q: b + 0.9, k: "t", v: 0.7, f: 110 }];
  return h;
}

export function bassPattern(style: string, L: number, beats: number, beatType: number): { q: number; d: number; n: "r" | "f" | "o" }[] {
  const comp = beatType === 8 && beats % 3 === 0;
  if (L >= 3.99 && L <= 4.01) {
    switch (style) {
      case "ballad": return [{ q: 0, d: 1.9, n: "r" }, { q: 2, d: 1.8, n: "r" }];
      case "rock": return [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((q) => ({ q, d: 0.45, n: q % 1 === 0 ? "r" : "o" }));
      case "bossa": return [{ q: 0, d: 1.4, n: "r" }, { q: 1.5, d: 0.45, n: "f" }, { q: 2, d: 1.4, n: "r" }, { q: 3.5, d: 0.45, n: "f" }];
      case "march": return [{ q: 0, d: 0.9, n: "r" }, { q: 1, d: 0.9, n: "f" }, { q: 2, d: 0.9, n: "r" }, { q: 3, d: 0.9, n: "f" }];
      default: return [{ q: 0, d: 1.4, n: "r" }, { q: 1.5, d: 0.45, n: "r" }, { q: 2, d: 0.95, n: "f" }, { q: 3, d: 0.95, n: "r" }];
    }
  }
  if (comp || Math.abs(L - 3) < 0.01) return comp ? [{ q: 0, d: 1.4, n: "r" }, { q: 1.5, d: 1.4, n: "f" }] : [{ q: 0, d: 0.95, n: "r" }, { q: 1, d: 0.9, n: "f" }, { q: 2, d: 0.9, n: "f" }];
  if (L >= 2) return [{ q: 0, d: (L / 2) * 0.92, n: "r" }, { q: L / 2, d: (L / 2) * 0.92, n: "f" }];
  return [{ q: 0, d: L * 0.92, n: "r" }];
}

function compPattern(style: string, L: number): number[] {
  if (Math.abs(L - 4) < 0.01) return ({ pop: [0, 1, 1.5, 2.5, 3], ballad: [0, 2], rock: [0, 0.5, 1, 2, 2.5, 3], bossa: [0, 1.5, 3], march: [0, 1, 2, 3] } as Record<string, number[]>)[style] || [0, 1, 2, 3];
  if (Math.abs(L - 3) < 0.01) return [0, 1, 2];
  if (Math.abs(L - 2) < 0.01) return [0, 1];
  return [0];
}
const voicing = (c: Chord, shift: number, up: boolean) => {
  let m = 48 + mod12(c.pc + shift);
  if (m >= 55) m -= 12;
  if (up) m += 12;
  return (KIND_IV[c.kind] || KIND_IV.major).map((i) => m + i);
};
const bassMidi = (pc: number, shift: number) => 33 + mod12(pc + shift + 3);

export interface BandEvents {
  drums: { t: number; k: string; v: number; f?: number }[];
  bass: { t: number; d: number; midi: number; v: number }[];
  comp: { t: number; d: number; notes: number[]; v: number; pad?: boolean }[];
  parts: Record<string, { t: number; d: number; midi: number }[]>;
  clicks: { t: number; a: boolean }[];
  barT: number[];
  total: number;
}

/** Sinh toàn bộ sự kiện (giây từ đầu dòng thời gian), genEvents của bản cũ. */
export function generateBand(S: BandScore, bars: Bar[], cfg: Pick<BandConfig, "bpm" | "shift" | "style" | "comp" | "ending">): BandEvents {
  const spq = 60 / cfg.bpm, sh = cfg.shift | 0;
  const ev: BandEvents = { drums: [], bass: [], comp: [], parts: {}, clicks: [], barT: [], total: 0 };
  const compMode = cfg.comp === "auto" ? ({ ballad: "arp", pop: "strum", rock: "strum", bossa: "strum", march: "pad" } as Record<string, string>)[cfg.style] || "strum" : cfg.comp;
  bars.forEach((b, bi) => {
    const T = b.qStart * spq;
    ev.barT.push(T);
    if (b.final && cfg.ending && b.drums > 0) ev.drums.push({ t: T, k: "c", v: 0.8 }, { t: T, k: "k", v: 1 });
    else if (b.drums > 0) {
      let hits = drumPattern(cfg.style, b.beats, b.beatType, b.drums);
      if (b.lastInSec && !b.final && b.drums >= 2) hits = hits.filter((h) => h.q < b.qLen - 1 - 1e-6).concat(fillHits(b.qLen, b.drums));
      if (b.first && bi > 0 && (b.drums >= 3 || b.type === "chorus")) hits.push({ q: 0, k: "c", v: 0.65 });
      hits.forEach((h) => ev.drums.push({ t: T + h.q * spq, k: h.k, v: h.v, f: h.f }));
    }
    const ch = b.chords.slice().sort((x, y) => x.q - y.q);
    ch.forEach((c, ci) => {
      const q0 = c.q, q1 = ci + 1 < ch.length ? ch[ci + 1].q : b.qLen, L = q1 - q0;
      if (L <= 0) return;
      const rootPc = c.bassPc != null ? c.bassPc : c.pc;
      const r = bassMidi(rootPc, sh);
      let f = r + 7;
      if (f > 46) f = r - 5;
      if (b.bass !== false) {
        if (b.final && cfg.ending) ev.bass.push({ t: T + q0 * spq, d: L * spq * 0.98, midi: r, v: 0.9 });
        else bassPattern(cfg.style, L, b.beats, b.beatType).forEach((p) => ev.bass.push({ t: T + (q0 + p.q) * spq, d: p.d * spq, midi: p.n === "f" ? f : p.n === "o" ? r + 12 : r, v: p.n === "o" ? 0.6 : 0.85 }));
      }
      if (b.comp !== false && compMode !== "off") {
        const nt = voicing(c, sh, compMode !== "pad");
        if (compMode === "pad" || (b.final && cfg.ending)) ev.comp.push({ t: T + q0 * spq, d: L * spq * 0.98, notes: nt, v: 0.5, pad: true });
        else if (compMode === "arp") {
          const seq = [0, 1, 2, 1];
          for (let q = 0; q < L - 1e-6; q += 0.5) {
            const i = seq[Math.round(q * 2) % 4] % nt.length;
            ev.comp.push({ t: T + (q0 + q) * spq, d: 0.9 * spq, notes: [nt[i] + (i === nt.length - 1 ? 12 : 0)], v: 0.5 });
          }
        } else compPattern(cfg.style, L).forEach((q, i) => {
          if (q < L) ev.comp.push({ t: T + (q0 + q) * spq, d: 0.8 * spq, notes: nt, v: i === 0 ? 0.55 : 0.4 });
        });
      }
    });
    if (b.src != null) {
      const M = S.measures[b.src];
      for (const p of S.parts) {
        const arr = S.notes[p.id] || [];
        const out = ev.parts[p.id] || (ev.parts[p.id] = []);
        for (const n of arr) {
          if (n.m !== b.src) continue;
          out.push({ t: T + (n.q - M.qStart) * spq, d: Math.max(0.05, n.d * spq), midi: n.midi + sh });
        }
      }
    }
  });
  const last = bars[bars.length - 1];
  ev.total = last ? (last.qStart + last.qLen) * spq : 0;
  bars.forEach((b) => {
    const comp = b.beatType === 8 && b.beats % 3 === 0, step = comp ? 1.5 : 4 / b.beatType;
    let i = 0;
    for (let q = 0; q < b.qLen - 1e-6; q += step, i++) ev.clicks.push({ t: (b.qStart + q) * spq, a: i === 0 });
  });
  return ev;
}

/** Điểm bắt đầu có tiếng trong file (giây), để gợi ý vị trí ô 1 khi căn beat/vocal. */
export function detectOnset(data: Float32Array, sampleRate: number): number {
  const w = Math.floor(sampleRate * 0.01), n = Math.floor(data.length / w), rms = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < w; j += 2) {
      const v = data[i * w + j];
      s += v * v;
    }
    rms[i] = Math.sqrt(s / (w / 2));
  }
  const sorted = [...rms].sort((a, b) => a - b), p95 = sorted[Math.floor(n * 0.95)] || 0, th = Math.max(0.01, p95 * 0.18);
  for (let i = 0; i < n; i++) if (rms[i] > th) return (i * w) / sampleRate;
  return 0;
}

/** Đóng gói PCM 16-bit WAV từ các kênh âm thanh. */
export function encodeWav(channels: Float32Array[], sampleRate: number): ArrayBuffer {
  const ch = channels.length, n = channels[0]?.length ?? 0;
  const data = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i));
  };
  w(0, "RIFF"); data.setUint32(4, 36 + n * ch * 2, true); w(8, "WAVE"); w(12, "fmt "); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
  data.setUint32(24, sampleRate, true); data.setUint32(28, sampleRate * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true); w(36, "data"); data.setUint32(40, n * ch * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let k = 0; k < ch; k++) {
    const s = clamp(channels[k][i], -1, 1);
    data.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    o += 2;
  }
  return data.buffer;
}
