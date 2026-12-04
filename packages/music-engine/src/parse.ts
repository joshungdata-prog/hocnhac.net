import { PPQ, type Ending, type Measure, type Clef, type Note, type Part, type Score, type TempoMark, type TimeSignature } from "./types";
import { child, children, descendants, num, path, text, type El } from "./xml";

const STEP_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const BEAT_UNIT_QUARTERS: Record<string, number> = {
  whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25, "32nd": 0.125,
};

export class ScoreParseError extends Error {}

type MeasureMarks = Omit<Measure, "index" | "number" | "startTick" | "durationTicks" | "timeSignature" | "implicit" | "endingNumbers">;

function emptyMarks(): MeasureMarks {
  return {
    repeatForward: false, repeatBackward: false, repeatTimes: 2, ending: null,
    segno: false, coda: false, toCoda: false, daCapo: false, dalSegno: false, fine: false,
    jumpToCoda: false, jumpToFine: false,
  };
}

function parseEndingNumbers(raw: string): number[] {
  return raw
    .split(/[,\s]+/)
    .map((s) => Number(s.replace(/\.$/, "")))
    .filter((n) => Number.isInteger(n) && n > 0);
}

/**
 * Đọc lời chỉ dẫn của cả ô nhịp (mọi bè, chữ thường, nối bằng dấu cách)
 * theo đúng các quy tắc của trình phát V10.14F, vì beat/vocal đã được căn theo nó.
 */
function readWords(words: string, marks: MeasureMarks) {
  const w = words.toLowerCase();
  if (!w.trim()) return;
  if (/\bsegno\b/.test(w)) marks.segno = true;
  // Bản cũ coi mọi chữ "coda" là đích Coda, kể cả "To Coda" / "al Coda"; ở đây loại hai cụm đó.
  if (/\bcoda\b/.test(w.replace(/\b(to|al)\s+coda\b/g, ""))) marks.coda = true;
  if (/\bd\.?\s*c\.?\b/.test(w)) marks.daCapo = true;
  if (/\bd\.?\s*s\.?\b/.test(w)) marks.dalSegno = true;
  if (/\bd\.?\s*s\.?\s*al\s+coda|\bd\.?\s*c\.?\s*al\s+coda/.test(w)) marks.jumpToCoda = true;
  if (/\bd\.?\s*s\.?\s*al\s+fine|\bd\.?\s*c\.?\s*al\s+fine/.test(w)) marks.jumpToFine = true;
  if (/to\s+coda/.test(w)) marks.toCoda = true;
  if (/\bfine\b/.test(w)) marks.fine = true;
}

function readSound(sound: El | null, marks: MeasureMarks): number | null {
  if (!sound) return null;
  if (sound.getAttribute("segno")) marks.segno = true;
  if (sound.getAttribute("coda")) marks.coda = true;
  if (sound.getAttribute("tocoda")) marks.toCoda = true;
  if ((sound.getAttribute("dacapo") ?? "").toLowerCase() === "yes") marks.daCapo = true;
  if (sound.hasAttribute("dalsegno")) marks.dalSegno = true;
  if ((sound.getAttribute("fine") ?? "").toLowerCase() === "yes") marks.fine = true;
  const t = Number(sound.getAttribute("tempo"));
  return Number.isFinite(t) && t > 0 ? t : null;
}

function metronomeBpm(direction: El): number | null {
  for (const dt of children(direction, "direction-type")) {
    const met = child(dt, "metronome");
    if (!met) continue;
    const unit = BEAT_UNIT_QUARTERS[text(child(met, "beat-unit"))];
    const per = num(child(met, "per-minute"), NaN);
    if (!unit || !Number.isFinite(per) || per <= 0) continue;
    const dotted = children(met, "beat-unit-dot").length > 0 ? 1.5 : 1;
    return per * unit * dotted;
  }
  return null;
}

/** Đọc MusicXML dạng score-partwise thành mô hình Score (tick, chưa trải lặp). */
export function parseMusicXmlDocument(doc: Document): Score {
  const root = doc.documentElement;
  if (!root || root.tagName === "parsererror" || descendants(root, "parsererror").length) {
    throw new ScoreParseError("Không đọc được MusicXML.");
  }
  if (root.tagName === "score-timewise") {
    throw new ScoreParseError("Chưa hỗ trợ MusicXML dạng score-timewise.");
  }
  if (root.tagName !== "score-partwise") throw new ScoreParseError("File không phải MusicXML.");

  const title = text(path(root, "work", "work-title")) || text(child(root, "movement-title"));

  const partNames = new Map<string, string>();
  const partInstruments = new Map<string, NonNullable<Part["instruments"]>>();
  const partPrograms = new Map<string, number>();
  for (const sp of children(child(root, "part-list"), "score-part")) {
    partNames.set(sp.getAttribute("id") ?? "", text(child(sp, "part-name")));
    const mids = children(sp, "midi-instrument");
    const list = children(sp, "score-instrument").map((si) => {
      const id = si.getAttribute("id") ?? "";
      const mi = mids.find((m) => m.getAttribute("id") === id);
      const u = num(child(mi ?? null, "midi-unpitched"), NaN);
      return { id, name: text(child(si, "instrument-name")), midiUnpitched: Number.isFinite(u) ? u : null };
    });
    if (list.length) partInstruments.set(sp.getAttribute("id") ?? "", list);
    const prog = num(child(mids[0] ?? null, "midi-program"), NaN);
    if (Number.isFinite(prog)) partPrograms.set(sp.getAttribute("id") ?? "", prog);
  }
  const partEls = children(root, "part");
  if (!partEls.length) throw new ScoreParseError("MusicXML không có bè nào.");
  const parts: Part[] = partEls.map((p) => {
    const id = p.getAttribute("id") ?? "";
    const instruments = partInstruments.get(id);
    const prog = partPrograms.get(id);
    return { id, name: partNames.get(id) ?? id, staves: 1, ...(instruments ? { instruments } : {}), ...(prog != null ? { midiProgram: prog } : {}) };
  });
  const measuresByPart = partEls.map((p) => children(p, "measure"));
  const measureCount = Math.max(...measuresByPart.map((m) => m.length));

  const divisions = parts.map(() => 1);
  // Khóa nhạc và hóa biểu đang dùng của từng khuông, đổi theo <attributes>.
  const clefs: Clef[][] = parts.map(() => []);
  const keys = parts.map(() => 0);
  const transposes = parts.map(() => 0);
  const clefOf = (pi: number, staff: number): Clef => clefs[pi][staff] ?? (staff === 1 ? { sign: "F", line: 4, octaveChange: 0 } : { sign: "G", line: 2, octaveChange: 0 });
  let timeSig: TimeSignature = { beats: 4, beatType: 4 };
  const measures: Measure[] = [];
  const notes: Note[] = [];
  const tempos: TempoMark[] = [];
  let measureStart = 0;
  let noteId = 0;

  for (let mi = 0; mi < measureCount; mi++) {
    const marks = emptyMarks();
    let contentTicks = 0;
    let implicit = false;
    let number = String(mi + 1);
    let ending: Ending | null = null as Ending | null;
    const wordList: string[] = [];

    partEls.forEach((_, pi) => {
      const mEl = measuresByPart[pi][mi];
      if (!mEl) return;
      if (pi === 0) {
        number = mEl.getAttribute("number") ?? number;
      }
      if (mEl.getAttribute("implicit") === "yes") implicit = true;

      // Vị trí tính bằng đơn vị divisions của bè, đổi sang tick khi ghi.
      let pos = 0;
      let maxPos = 0;
      let lastStart = 0;
      const toTick = (p: number) => Math.round((p * PPQ) / divisions[pi]);

      for (const el of children(mEl)) {
        switch (el.tagName) {
          case "attributes": {
            const d = num(child(el, "divisions"), 0);
            if (d > 0) divisions[pi] = d;
            const st = num(child(el, "staves"), 0);
            if (st > parts[pi].staves) parts[pi].staves = st;
            const tr = child(el, "transpose");
            if (tr) {
              transposes[pi] = num(child(tr, "chromatic")) + 12 * num(child(tr, "octave-change"));
              if (parts[pi].transpose === undefined && transposes[pi]) parts[pi].transpose = transposes[pi];
            }
            const key = child(el, "key");
            if (key && child(key, "fifths")) keys[pi] = Math.max(-7, Math.min(7, num(child(key, "fifths"))));
            for (const c of children(el, "clef")) {
              const n = Math.max(0, (Number(c.getAttribute("number")) || 1) - 1);
              const sign = text(child(c, "sign")) || "G";
              const line = num(child(c, "line"), sign === "F" ? 4 : sign === "C" ? 3 : 2);
              clefs[pi][n] = { sign, line: line >= 1 && line <= 5 ? line : 2, octaveChange: num(child(c, "clef-octave-change")) };
            }
            const time = child(el, "time");
            if (time && pi === 0) {
              const beats = num(child(time, "beats"), NaN);
              const beatType = num(child(time, "beat-type"), NaN);
              if (beats > 0 && beatType > 0) timeSig = { beats, beatType };
            }
            break;
          }
          case "backup":
            pos = Math.max(0, pos - num(child(el, "duration")));
            break;
          case "forward":
            pos += num(child(el, "duration"));
            maxPos = Math.max(maxPos, pos);
            break;
          case "direction": {
            for (const dt of children(el, "direction-type")) {
              if (child(dt, "segno")) marks.segno = true;
              if (child(dt, "coda")) marks.coda = true;
              for (const w of children(dt, "words")) wordList.push(text(w));
            }
            const bpm = readSound(child(el, "sound"), marks) ?? metronomeBpm(el);
            if (bpm && pi === 0) tempos.push({ tick: measureStart + toTick(pos), bpm });
            break;
          }
          case "sound": {
            // Như bản cũ: chỉ <sound> trong <direction> mới mang dấu điều hướng.
            const bpm = readSound(el, emptyMarks());
            if (bpm && pi === 0) tempos.push({ tick: measureStart + toTick(pos), bpm });
            break;
          }
          case "barline": {
            const rep = child(el, "repeat");
            if (rep) {
              const dir = rep.getAttribute("direction");
              if (dir === "forward") marks.repeatForward = true;
              if (dir === "backward") {
                marks.repeatBackward = true;
                const times = Number(rep.getAttribute("times"));
                if (Number.isInteger(times) && times >= 2) marks.repeatTimes = times;
              }
            }
            const end = child(el, "ending");
            if (end) {
              const type = end.getAttribute("type");
              const nums = parseEndingNumbers(end.getAttribute("number") ?? "");
              ending = ending ?? { numbers: nums, start: false, end: false };
              if (nums.length) ending.numbers = nums;
              if (type === "start") ending.start = true;
              if (type === "stop" || type === "discontinue") ending.end = true;
            }
            break;
          }
          case "note": {
            const isChord = !!child(el, "chord");
            const isGrace = !!child(el, "grace");
            const isCue = !!child(el, "cue");
            const dur = isGrace ? 0 : num(child(el, "duration"));
            const start = isChord ? lastStart : pos;
            const staff = Math.max(0, num(child(el, "staff"), 1) - 1);
            const pitch = child(el, "pitch");
            let midi: number | null = null;
            let step: string | null = null;
            let octave: number | null = null;
            if (pitch) {
              const s = text(child(pitch, "step"));
              const o = num(child(pitch, "octave"), NaN);
              if (s in STEP_PC && Number.isFinite(o)) {
                midi = STEP_PC[s] + num(child(pitch, "alter")) + 12 * (o + 1);
                step = s;
                octave = o;
              }
            } else {
              // Dấu lặng / nốt không cao độ: vị trí in trên khuông.
              const holder = child(el, "rest") ?? child(el, "unpitched");
              const s = text(child(holder, "display-step"));
              const o = num(child(holder, "display-octave"), NaN);
              if (s in STEP_PC && Number.isFinite(o)) {
                step = s;
                octave = o;
              }
            }
            const stemDir = text(child(el, "stem"));
            const beam1 = children(el, "beam").find((b) => (b.getAttribute("number") ?? "1") === "1");
            const ties = [...children(el, "tie"), ...children(child(el, "notations"), "tied")];
            const fingering = text(path(el, "notations", "technical", "fingering")) || null;
            if (!isCue) {
              notes.push({
                id: noteId++,
                part: pi,
                staff,
                voice: text(child(el, "voice")) || "1",
                measure: mi,
                tick: measureStart + toTick(start),
                durationTicks: toTick(dur),
                rest: !!child(el, "rest"),
                midi,
                chord: isChord,
                grace: isGrace,
                tieStart: ties.some((t) => t.getAttribute("type") === "start"),
                tieStop: ties.some((t) => t.getAttribute("type") === "stop"),
                fingering,
                step,
                octave,
                noteType: text(child(el, "type")) || null,
                dots: children(el, "dot").length,
                accidental: text(child(el, "accidental")) || null,
                stem: stemDir === "up" || stemDir === "down" ? stemDir : null,
                beam: beam1 ? text(beam1) || null : null,
                clef: { ...clefOf(pi, staff) },
                ...(transposes[pi] && midi !== null ? { transpose: transposes[pi] } : {}),
                keyFifths: keys[pi],
                ...(child(el, "unpitched") ? { unpitched: true, instrument: child(el, "instrument")?.getAttribute("id") ?? null, notehead: text(child(el, "notehead")) || null } : {}),
              });
            }
            if (!isGrace) lastStart = start;
            if (!isChord && !isGrace) pos += dur;
            maxPos = Math.max(maxPos, pos, start + dur);
            break;
          }
        }
      }
      contentTicks = Math.max(contentTicks, toTick(maxPos));
    });

    readWords(wordList.join(" "), marks);
    const expected = Math.round((timeSig.beats * 4 * PPQ) / timeSig.beatType);
    const durationTicks = implicit ? Math.max(1, contentTicks) : Math.max(expected, contentTicks);
    measures.push({
      index: mi, number, startTick: measureStart, durationTicks, timeSignature: { ...timeSig }, implicit,
      ...marks, ending, endingNumbers: [],
    });
    measureStart += durationTicks;
  }

  // Volta kéo dài nhiều ô: các ô ở giữa thuộc cùng lượt lặp với ô mở.
  let active: number[] = [];
  for (const m of measures) {
    if (m.ending?.start) active = [...m.ending.numbers];
    const own = m.ending?.numbers ?? [];
    m.endingNumbers = [...new Set([...own, ...active])].sort((a, b) => a - b);
    if (m.ending?.end) active = [];
  }

  // Bỏ các mốc tempo trùng tick, giữ cái cuối.
  const byTick = new Map<number, number>();
  for (const t of tempos) byTick.set(t.tick, t.bpm);
  const tempoList = [...byTick.entries()].sort((a, b) => a[0] - b[0]).map(([tick, bpm]) => ({ tick, bpm }));

  return { title, parts, measures, notes, tempos: tempoList, durationTicks: measureStart };
}

/** Đọc chuỗi MusicXML bằng DOMParser được truyền vào (trình duyệt hoặc xmldom). */
export function parseMusicXml(xml: string, parser: { parseFromString(s: string, type: string): Document } = new DOMParser()): Score {
  return parseMusicXmlDocument(parser.parseFromString(xml, "application/xml"));
}
