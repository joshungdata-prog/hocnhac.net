import { PPQ, type DrawnMeasure, type DrawnNote } from "@hocnhac/music-engine";

// Kiểu tối thiểu của đối tượng OSMD cần đọc (tránh phụ thuộc kiểu nội bộ của thư viện).
interface Pt { x: number; y: number }
interface Box { AbsolutePosition: Pt; Size: { width: number; height: number } }
interface OsmdNote { sourceNote: { isRest(): boolean; IsGraceNote?: boolean; ParentVoiceEntry?: { IsGrace?: boolean } }; PositionAndShape: Box }
interface OsmdStaffEntry { relInMeasureTimestamp: { RealValue: number }; PositionAndShape: Box; graphicalVoiceEntries: { notes: OsmdNote[] }[] }
interface OsmdMeasure { staffEntries: OsmdStaffEntry[]; PositionAndShape: Box; parentSourceMeasure?: { measureListIndex: number } }
export interface OsmdLike {
  zoom: number;
  GraphicSheet: { MeasureList: (OsmdMeasure | undefined)[][] };
}

/** Đơn vị vẽ của OSMD đổi ra px ở zoom 1. */
const UNIT = 10;

/**
 * Đọc vị trí các nốt và ô nhịp OSMD vừa vẽ, đổi sang px trong vùng chứa
 * (cộng độ lệch của thẻ SVG so với vùng chứa).
 */
export function readOsmdLayout(osmd: OsmdLike, offset: { x: number; y: number }) {
  const k = UNIT * osmd.zoom;
  const px = (p: Pt) => ({ x: offset.x + p.x * k, y: offset.y + p.y * k });
  const notes: DrawnNote[] = [];
  const measures: DrawnMeasure[] = [];
  osmd.GraphicSheet.MeasureList.forEach((staves, i) => {
    const list = (staves ?? []).filter(Boolean) as OsmdMeasure[];
    if (!list.length) return;
    const measure = list[0].parentSourceMeasure?.measureListIndex ?? i;
    let top = Infinity;
    let bottom = -Infinity;
    list.forEach((gm, staff) => {
      const p = px(gm.PositionAndShape.AbsolutePosition);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y + 4 * k);
      for (const se of gm.staffEntries) {
        const relTick = Math.round(se.relInMeasureTimestamp.RealValue * 4 * PPQ);
        const sx = px(se.PositionAndShape.AbsolutePosition).x;
        for (const ve of se.graphicalVoiceEntries) {
          for (const n of ve.notes) {
            if (n.sourceNote.IsGraceNote || n.sourceNote.ParentVoiceEntry?.IsGrace) continue;
            const np = px(n.PositionAndShape.AbsolutePosition);
            notes.push({ measure, staff, relTick, x: sx, y: np.y, rest: n.sourceNote.isRest() });
          }
        }
      }
    });
    const first = list[0];
    const p0 = px(first.PositionAndShape.AbsolutePosition);
    measures.push({ measure, x: p0.x, width: first.PositionAndShape.Size.width * k, top, bottom });
  });
  return { notes, measures };
}

interface LyricOsmd {
  EngravingRules: { DefaultColorLyrics: string };
  GraphicSheet: {
    MeasureList: ({ staffEntries: { LyricsEntries?: { LyricsEntry?: { VerseNumber: string }; GraphicalLabel?: { SVGNode?: Node } }[] }[] } | undefined)[][];
  };
}

/** Lời hát màu tím như bản cũ (đặt trước khi vẽ). OSMD không đọc màu lời trong MusicXML. */
export function setLyricColor(osmd: unknown, color: string) {
  (osmd as LyricOsmd).EngravingRules.DefaultColorLyrics = color;
}

/** Sau khi vẽ: tô màu riêng cho dòng tên nốt (là lời số lớn nhất do displayXml thêm vào). */
export function inkNoteNameLyrics(osmd: unknown, color: string) {
  const sheet = (osmd as LyricOsmd).GraphicSheet;
  const entries: { verse: number; node?: Node }[] = [];
  for (const staves of sheet.MeasureList) {
    for (const gm of staves ?? []) {
      for (const se of gm?.staffEntries ?? []) {
        for (const le of se.LyricsEntries ?? []) {
          entries.push({ verse: Number(le.LyricsEntry?.VerseNumber) || 1, node: le.GraphicalLabel?.SVGNode });
        }
      }
    }
  }
  const top = Math.max(0, ...entries.map((e) => e.verse));
  for (const e of entries) {
    if (e.verse !== top || !e.node) continue;
    const el = e.node as Element;
    el.setAttribute("fill", color);
    el.querySelectorAll?.("text, tspan").forEach((t) => t.setAttribute("fill", color));
  }
}
