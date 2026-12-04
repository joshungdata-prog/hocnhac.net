import { DOMParser } from "@xmldom/xmldom";
import { parseMusicXml } from "../src/parse";

export const xmlParser = new DOMParser() as unknown as { parseFromString(s: string, t: string): Document };

export function parse(xml: string) {
  return parseMusicXml(xml, xmlParser);
}

/** Một nốt đen cao độ `step` octave 4 (divisions = 1 trừ khi đổi). */
export function n(step: string, opts: { dur?: number; type?: string; octave?: number; extra?: string; chord?: boolean; voice?: number; staff?: number; rest?: boolean } = {}) {
  const pitch = opts.rest ? "<rest/>" : `<pitch><step>${step}</step><octave>${opts.octave ?? 4}</octave></pitch>`;
  return `<note>${opts.chord ? "<chord/>" : ""}${pitch}<duration>${opts.dur ?? 1}</duration>${opts.voice ? `<voice>${opts.voice}</voice>` : ""}<type>${opts.type ?? "quarter"}</type>${opts.staff ? `<staff>${opts.staff}</staff>` : ""}${opts.extra ?? ""}</note>`;
}

export function bar(content: string, opts: { number?: string; implicit?: boolean; attrs?: string; left?: string; right?: string } = {}) {
  return `<measure number="${opts.number ?? "1"}"${opts.implicit ? ' implicit="yes"' : ""}>${opts.attrs ?? ""}${opts.left ? `<barline location="left">${opts.left}</barline>` : ""}${content}${opts.right ? `<barline location="right">${opts.right}</barline>` : ""}</measure>`;
}

export const ATTR_44 = "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>";
export const fourQuarters = (s = "C") => n(s) + n(s) + n(s) + n(s);
export const tempo = (bpm: number) => `<direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>`;
export const words = (w: string, sound = "") => `<direction><direction-type><words>${w}</words></direction-type>${sound}</direction>`;
export const repeatFwd = '<repeat direction="forward"/>';
export const repeatBack = (times?: number) => `<repeat direction="backward"${times ? ` times="${times}"` : ""}/>`;
export const ending = (num: string, type: string) => `<ending number="${num}" type="${type}"/>`;

export function score(measures: string[], parts = 1): string {
  const partList = Array.from({ length: parts }, (_, i) => `<score-part id="P${i + 1}"><part-name>Part ${i + 1}</part-name></score-part>`).join("");
  const body = Array.from({ length: parts }, (_, i) => `<part id="P${i + 1}">${measures.join("")}</part>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>Test</work-title></work><part-list>${partList}</part-list>${body}</score-partwise>`;
}

/** Đặt số ô nhịp tự động; ô đầu mang thuộc tính nhịp. */
export function simple(measures: ((attrs: string) => string)[]): string {
  return score(measures.map((f, i) => f(i === 0 ? ATTR_44 : "")));
}
