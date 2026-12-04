import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { DOMParser } from "@xmldom/xmldom";
import { describe, expect, it } from "vitest";
import {
  bassPattern, blankBandScore, buildBars, chordLabel, defaultProgression, detectOnset, drumPattern, encodeWav, flatPreferred, generateBand,
  parseBandScore, parseProgression, partKind, sectionPresets, type BandConfig,
} from "../src/band";

// Chạy phần CORE của band/index.js bản cũ để so kết quả.
const mod: { exports: Record<string, unknown> } = { exports: {} };
runInNewContext(readFileSync(new URL("../../../legacy/v10.14f/lesson-modules/band/index.js", import.meta.url), "utf8"), { module: mod, URL, window: { TNMModules: { register() {} } } });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const L = mod.exports as any;
const norm = (v: unknown) => JSON.parse(JSON.stringify(v));
const doc = (s: string) => new DOMParser().parseFromString(s, "text/xml") as unknown as Document;

const harmony = (step: string, kind: string, alter = 0, bass?: string) =>
  `<harmony><root><root-step>${step}</root-step>${alter ? `<root-alter>${alter}</root-alter>` : ""}</root><kind>${kind}</kind>${bass ? `<bass><bass-step>${bass}</bass-step></bass>` : ""}</harmony>`;
const note = (step: string, oct: number, dur: number, extra = "") => `<note><pitch><step>${step}</step><octave>${oct}</octave></pitch><duration>${dur}</duration>${extra}</note>`;
const XML = `<?xml version="1.0"?><score-partwise><work><work-title>Thử Band</work-title></work>
<part-list><score-part id="P1"><part-name>Voice</part-name></score-part><score-part id="P2"><part-name>Trumpet in Bb</part-name></score-part></part-list>
<part id="P1">
<measure number="0"><attributes><divisions>2</divisions><key><fifths>-1</fifths><mode>major</mode></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
<direction><sound tempo="96"/></direction>${note("C", 5, 2)}</measure>
<measure number="1">${harmony("F", "major")}${note("F", 4, 4)}${harmony("B", "dominant", -1)}${note("A", 4, 4, "<tie type=\"start\"/>")}</measure>
<measure number="2">${note("A", 4, 2, "<tie type=\"stop\"/>")}${note("G", 4, 6)}</measure>
<measure number="3">${harmony("D", "minor-seventh")}${note("D", 5, 4)}${harmony("C", "suspended-fourth", 0, "E")}${note("C", 5, 4)}</measure>
<measure number="4"><attributes><time><beats>3</beats><beat-type>4</beat-type></time></attributes>${harmony("G", "minor-ninth")}${note("G", 4, 6)}</measure>
<measure number="5"><attributes><time><beats>6</beats><beat-type>8</beat-type></time></attributes>${harmony("F", "major")}${note("F", 4, 6)}</measure>
</part>
<part id="P2">
${[0, 1, 2, 3, 4, 5].map((i) => `<measure number="${i}">${i === 0 ? '<attributes><divisions>1</divisions></attributes>' : ""}${note("D", 5, i === 0 ? 1 : 3)}<backup><duration>1</duration></backup>${note("F", 5, 1)}</measure>`).join("")}
</part></score-partwise>`;

const score = () => parseBandScore(doc(XML));
const legacyScore = () => L.parseScore(doc(XML));

describe("Band Studio", () => {
  it("đọc bản nhạc (hợp âm, bè, ô lấy đà, nhịp đổi) giống bản cũ", () => {
    const S = score();
    expect(norm(S)).toEqual(norm(legacyScore()));
    expect(S.measures[0].qLen).toBe(1);
    expect(S.bpm).toBe(96);
    expect(S.notes.P1.find((n) => n.m === 1 && n.midi === 69)?.d).toBe(3);
  });

  it("vòng hợp âm, tên hợp âm, giọng mặc định", () => {
    for (const t of ["C G Am F", "G.D Em7 Bb/D | F#m7b5,Cmaj7", "X Y C"]) expect(norm(parseProgression(t))).toEqual(norm(L.parseProg(t)));
    for (let f = -7; f <= 7; f++) for (const mode of ["major", "minor"] as const) {
      expect(defaultProgression({ fifths: f, mode })).toBe(L.defaultProgText({ fifths: f, mode }));
      for (let sh = -6; sh <= 6; sh++) expect(flatPreferred(f, sh)).toBe(L.flatPref(f, sh));
    }
    for (const c of [{ pc: 10, kind: "dominant", bassPc: null }, { pc: 0, kind: "suspended-fourth", bassPc: 4 }, { pc: 2, kind: "half-diminished", bassPc: 2 }])
      for (const sh of [-3, 0, 5]) for (const fl of [true, false]) expect(chordLabel(c, sh, fl)).toBe(L.chordLabel(c, sh, fl));
    for (const n of ["Drum Set", "Trumpet in Bb", "Bass Guitar", "Violin", "Flute", "Soprano", "Piano", ""]) expect(partKind(n)).toBe(L.partKind(n));
  });

  it("mẫu trống và bass theo phong cách, nhịp", () => {
    for (const st of ["pop", "ballad", "rock", "bossa", "march"]) for (const [b, t] of [[4, 4], [3, 4], [2, 4], [6, 8], [5, 4]]) for (const lv of [0, 1, 2, 3]) {
      expect(norm(drumPattern(st, b, t, lv))).toEqual(norm(L.drumPattern(st, b, t, lv)));
      for (const len of [4, 3, 2, 1, 1.5]) expect(norm(bassPattern(st, len, b, t))).toEqual(norm(L.bassPattern(st, len, b, t)));
    }
  });

  it("dựng ô nhịp và sinh sự kiện giống bản cũ (theo bản nhạc và tự tạo)", () => {
    const S = score(), LS = legacyScore();
    const base = { prog: "", bpm: 96, shift: 0, style: "pop", comp: "auto", ending: true } as const;
    const cfgs: Partial<BandConfig>[] = [
      { mode: "score", sections: [] },
      { mode: "score", startBar: 3, endBar: 5, sections: [], shift: 2, style: "rock", comp: "arp" },
      { mode: "arrange", sections: sectionPresets("band", S), style: "ballad", comp: "pad", ending: false },
      { mode: "arrange", sections: sectionPresets("hymn", S), style: "march", prog: "Dm Bb.C F", shift: -3 },
      { mode: "arrange", sections: [{ type: "chorus", bars: 3, src: "prog", from: 1, prog: "G Em", drums: 3, bass: false, comp: true }, { type: "verse", bars: 2, src: "score", from: 4, prog: "", drums: null, bass: true, comp: false }], style: "bossa", comp: "strum" },
    ];
    for (const c of cfgs) {
      const cfg = { ...base, ...c } as BandConfig;
      const bars = buildBars(S, cfg);
      expect(norm(bars)).toEqual(norm(L.buildBars(LS, cfg)));
      expect(norm(generateBand(S, bars, cfg))).toEqual(norm(L.genEvents(LS, L.buildBars(LS, cfg), cfg)));
    }
  });

  it("bài chưa có MusicXML vẫn tự tạo backing", () => {
    const S = blankBandScore(80);
    const cfg = { mode: "arrange", sections: sectionPresets("basic", S), prog: "", bpm: 80, shift: 0, style: "pop", comp: "auto", ending: true } as BandConfig;
    const bars = buildBars(S, cfg);
    expect(bars.length).toBe(24);
    expect(bars[0].chords[0].pc).toBe(0);
    const ev = generateBand(S, bars, cfg);
    expect(ev.total).toBeCloseTo(24 * 4 * 0.75);
    expect(ev.drums.length).toBeGreaterThan(50);
  });

  it("tìm điểm có tiếng và đóng gói WAV", () => {
    const sr = 8000, d = new Float32Array(sr);
    for (let i = 4000; i < sr; i++) d[i] = Math.sin(i / 3) * 0.5;
    expect(detectOnset(d, sr)).toBeCloseTo(0.5, 1);
    const wav = new DataView(encodeWav([d, d], sr));
    expect(wav.byteLength).toBe(44 + sr * 4);
    expect(String.fromCharCode(wav.getUint8(8), wav.getUint8(9), wav.getUint8(10), wav.getUint8(11))).toBe("WAVE");
  });
});
