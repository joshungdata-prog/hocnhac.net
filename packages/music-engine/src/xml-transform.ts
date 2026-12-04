/**
 * Biến đổi MusicXML trước khi phát/vẽ, chuyển từ front.js của bản V10.14F:
 * chọn tay (filterMusicXML), dịch giọng (transposeMusicXML), và chuẩn bị bản hiển thị
 * (lời hát màu tím, tên nốt Đô Rê Mi). Chỉ dùng DOM cơ bản (childNodes, getElementsByTagName)
 * để chạy được cả trong trình duyệt lẫn @xmldom/xmldom.
 */

export type HandMode = "both" | "right" | "left";

interface XmlTools {
  parser?: { parseFromString(s: string, type: string): Document };
  serializer?: { serializeToString(n: Node): string };
}

const kids = (el: Element, tag?: string): Element[] => {
  const out: Element[] = [];
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1 && (!tag || (n as Element).localName === tag || (n as Element).tagName === tag)) out.push(n as Element);
  }
  return out;
};
const kid = (el: Element, tag: string) => kids(el, tag)[0] ?? null;
const all = (root: Document | Element, tag: string): Element[] => Array.from(root.getElementsByTagName(tag));
const txt = (el: Element | null) => (el?.textContent ?? "").trim();
const rm = (el: Element) => el.parentNode?.removeChild(el);

function load(xml: string, t: XmlTools): Document {
  const parser = t.parser ?? new DOMParser();
  const doc = parser.parseFromString(xml, "application/xml");
  if (!doc.documentElement || all(doc, "parsererror").length) throw new Error("Không đọc được MusicXML.");
  return doc;
}
const save = (doc: Document, t: XmlTools) => (t.serializer ?? new XMLSerializer()).serializeToString(doc);

/**
 * Chỉ giữ một tay. Hai tay có thể là 2 khuông của 1 bè, hoặc 2 bè một khuông: chọn theo thứ tự
 * khuông của cả bản (tay phải = khuông đầu, tay trái = khuông thứ hai), như bản cũ.
 */
export function filterHandXml(xml: string, mode: HandMode, t: XmlTools = {}): string {
  if (mode === "both") return xml;
  const doc = load(xml, t);
  const score = doc.documentElement;
  const parts = kids(score, "part");
  const lanes: { part: Element; staff: number }[] = [];
  for (const part of parts) {
    const nums = new Set<number>();
    for (const m of kids(part, "measure")) {
      for (const attrs of kids(m, "attributes")) {
        const count = Number(txt(kid(attrs, "staves")));
        if (count > 0 && count <= 16) for (let i = 1; i <= count; i++) nums.add(i);
        for (const c of kids(attrs, "clef")) {
          const k = Number(c.getAttribute("number"));
          if (k > 0) nums.add(k);
        }
      }
      for (const n of kids(m, "note")) {
        const k = Number(txt(kid(n, "staff")));
        if (k > 0) nums.add(k);
      }
    }
    if (!nums.size) nums.add(1);
    [...nums].sort((a, b) => a - b).forEach((staff) => lanes.push({ part, staff }));
  }
  const chosen = lanes[mode === "left" && lanes.length > 1 ? 1 : 0];
  if (!chosen) return xml;
  const wanted = String(chosen.staff);
  for (const part of parts) {
    if (part !== chosen.part) {
      rm(part);
      continue;
    }
    for (const m of kids(part, "measure")) {
      for (const n of kids(m, "note")) {
        const st = kid(n, "staff");
        const num = st ? txt(st) : "1";
        if (num !== wanted) rm(n);
        else if (st) st.textContent = "1";
      }
      // Hướng dẫn/hợp âm gắn khuông khác cũng bỏ đi, giữ cái không ghi khuông.
      for (const d of [...kids(m, "direction"), ...kids(m, "harmony")]) {
        const st = kid(d, "staff");
        if (st && txt(st) !== wanted) rm(d);
        else if (st) st.textContent = "1";
      }
      for (const attrs of kids(m, "attributes")) {
        const staves = kid(attrs, "staves");
        if (staves) staves.textContent = "1";
        for (const c of kids(attrs, "clef")) {
          if ((c.getAttribute("number") || "1") !== wanted) rm(c);
          else c.setAttribute("number", "1");
        }
        for (const sd of kids(attrs, "staff-details")) {
          if ((sd.getAttribute("number") || "1") !== wanted) rm(sd);
          else sd.setAttribute("number", "1");
        }
      }
    }
  }
  const partList = kid(score, "part-list");
  if (partList) {
    const keep = new Set(kids(score, "part").map((p) => p.getAttribute("id")));
    for (const sp of kids(partList, "score-part")) if (!keep.has(sp.getAttribute("id"))) rm(sp);
  }
  return save(doc, t);
}

const STEP_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP: [string, number][] = [["C", 0], ["C", 1], ["D", 0], ["D", 1], ["E", 0], ["F", 0], ["F", 1], ["G", 0], ["G", 1], ["A", 0], ["A", 1], ["B", 0]];
const FLAT: [string, number][] = [["C", 0], ["D", -1], ["D", 0], ["E", -1], ["E", 0], ["F", 0], ["G", -1], ["G", 0], ["A", -1], ["A", 0], ["B", -1], ["B", 0]];
const pcOf = (n: number) => ((n % 12) + 12) % 12;

/** Dịch giọng −12…+12 nửa cung: hóa biểu, nốt và hợp âm, cách viết thăng/giáng theo hóa biểu mới. */
export function transposeXml(xml: string, semitonesIn: number, t: XmlTools = {}): string {
  const semitones = Math.max(-12, Math.min(12, Math.trunc(Number(semitonesIn) || 0)));
  if (!semitones) return xml;
  const doc = load(xml, t);
  let firstFifths: number | null = null;
  for (const key of all(doc, "key")) {
    const f = kid(key, "fifths");
    if (!f) continue;
    const target = pcOf(pcOf(7 * Number(txt(f) || 0)) + semitones);
    const cands: number[] = [];
    for (let n = -7; n <= 7; n++) if (pcOf(7 * n) === target) cands.push(n);
    if (cands.length) {
      const next = cands.sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      f.textContent = String(next);
      if (firstFifths === null) firstFifths = next;
    }
  }
  const preferFlat = firstFifths !== null ? firstFifths < 0 : semitones < 0;
  const nameFor = (pc: number, flat: boolean) => (flat ? FLAT : SHARP)[pcOf(pc)];

  for (const note of all(doc, "note")) {
    const pitch = kid(note, "pitch");
    if (!pitch) continue;
    const st = kid(pitch, "step");
    const oc = kid(pitch, "octave");
    if (!st || !oc) continue;
    let ae = kid(pitch, "alter");
    const oldAlt = Number(txt(ae) || 0);
    const midi = (Number(txt(oc)) + 1) * 12 + (STEP_PC[txt(st)] ?? 0) + oldAlt + semitones;
    const [ns, na] = nameFor(pcOf(midi), preferFlat || oldAlt < 0);
    st.textContent = ns;
    oc.textContent = String(Math.floor(midi / 12) - 1);
    if (na) {
      if (!ae) {
        ae = doc.createElementNS(pitch.namespaceURI, "alter");
        pitch.insertBefore(ae, oc);
      }
      ae.textContent = String(na);
    } else if (ae) rm(ae);
    for (const acc of kids(note, "accidental")) rm(acc);
  }

  const harmonyPitch = (parent: Element | null, stepTag: string, alterTag: string) => {
    if (!parent) return;
    const st = kid(parent, stepTag);
    if (!st) return;
    const ae = kid(parent, alterTag);
    const oldAlt = Number(txt(ae) || 0);
    const [ns, na] = nameFor((STEP_PC[txt(st)] ?? 0) + oldAlt + semitones, preferFlat || oldAlt < 0);
    st.textContent = ns;
    if (na) {
      const a = ae ?? doc.createElementNS(parent.namespaceURI, alterTag);
      if (!ae) parent.insertBefore(a, st.nextSibling);
      a.textContent = String(na);
    } else if (ae) rm(ae);
  };
  for (const h of all(doc, "harmony")) {
    harmonyPitch(kid(h, "root"), "root-step", "root-alter");
    harmonyPitch(kid(h, "bass"), "bass-step", "bass-alter");
  }
  return save(doc, t);
}

const SOLFEGE: Record<string, string> = { C: "Đô", D: "Rê", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
export const LYRIC_COLOR = "#8541a6";
export const NOTE_NAME_COLOR = "#19a7e0";

/**
 * Bản chỉ để vẽ (không dùng để phát): lời hát màu tím như bản cũ, ẩn lời nếu cần,
 * và thêm một dòng tên nốt (Đô Rê Mi, màu xanh) dưới nốt cao nhất của mỗi thời điểm trên mỗi khuông.
 */
export function displayXml(xml: string, opts: { lyrics?: boolean; noteNames?: boolean } = {}, t: XmlTools = {}): string {
  const showLyrics = opts.lyrics !== false;
  if (showLyrics && !opts.noteNames && !all(load(xml, t), "lyric").length) return xml;
  const doc = load(xml, t);
  const lyrics = all(doc, "lyric");
  if (!showLyrics) lyrics.forEach(rm);
  else
    for (const l of lyrics) {
      l.setAttribute("color", LYRIC_COLOR);
      for (const x of kids(l, "text")) x.setAttribute("color", LYRIC_COLOR);
    }
  if (opts.noteNames) {
    const verse = Math.max(0, ...(showLyrics ? lyrics : []).map((l) => Number(l.getAttribute("number")) || 1)) + 1;
    const ns = doc.documentElement.namespaceURI;
    const num = (el: Element, tag: string) => Number(txt(kid(el, tag)) || 0);
    for (const part of kids(doc.documentElement, "part")) {
      for (const m of kids(part, "measure")) {
        let clock = 0;
        let lastOnset = 0;
        const best = new Map<string, { anchor: Element; step: string; chroma: number }>();
        for (const el of kids(m)) {
          const tag = el.localName || el.tagName;
          if (tag === "backup") clock -= num(el, "duration");
          else if (tag === "forward") clock += num(el, "duration");
          if (tag !== "note") continue;
          const chord = !!kid(el, "chord");
          const grace = !!kid(el, "grace");
          const onset = chord ? lastOnset : clock;
          if (!chord) lastOnset = onset;
          if (!chord && !grace) clock += num(el, "duration");
          if (kid(el, "rest") || grace) continue;
          const pitch = kid(el, "pitch");
          const step = pitch ? txt(kid(pitch, "step")) : "";
          if (!(step in SOLFEGE)) continue;
          const chroma = num(pitch!, "octave") * 12 + STEP_PC[step] + num(pitch!, "alter");
          const key = `${txt(kid(el, "staff")) || "1"}|${onset}`;
          const cur = best.get(key);
          if (!cur) best.set(key, { anchor: el, step, chroma });
          else if (chroma > cur.chroma) best.set(key, { anchor: cur.anchor, step, chroma });
        }
        for (const { anchor, step } of best.values()) {
          const lyric = doc.createElementNS(ns, "lyric");
          lyric.setAttribute("number", String(verse));
          lyric.setAttribute("name", "note-names");
          lyric.setAttribute("color", NOTE_NAME_COLOR);
          const syl = doc.createElementNS(ns, "syllabic");
          syl.textContent = "single";
          const text = doc.createElementNS(ns, "text");
          text.textContent = SOLFEGE[step];
          text.setAttribute("color", NOTE_NAME_COLOR);
          lyric.appendChild(syl);
          lyric.appendChild(text);
          anchor.appendChild(lyric);
        }
      }
    }
  }
  return save(doc, t);
}
