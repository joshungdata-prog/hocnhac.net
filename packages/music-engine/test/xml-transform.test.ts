import { describe, expect, it } from "vitest";
import { XMLSerializer } from "@xmldom/xmldom";
import { displayXml, filterHandXml, transposeXml } from "../src/index";
import { bar, n, parse, score, xmlParser } from "./helpers";

const tools = { parser: xmlParser, serializer: new XMLSerializer() as unknown as { serializeToString(n: Node): string } };
const ATTR_PIANO = "<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number=\"1\"><sign>G</sign><line>2</line></clef><clef number=\"2\"><sign>F</sign><line>4</line></clef></attributes>";
const piano = score([bar(
  n("E", { staff: 1, voice: 1, type: "whole", dur: 4 }) + "<backup><duration>4</duration></backup>" + n("C", { staff: 2, voice: 5, octave: 3, type: "whole", dur: 4 }),
  { attrs: ATTR_PIANO },
)]);

describe("chọn tay", () => {
  it("tay phải giữ khuông 1, tay trái giữ khuông 2 (đổi thành khuông 1)", () => {
    const r = parse(filterHandXml(piano, "right", tools));
    expect(r.notes.map((x) => x.midi)).toEqual([64]);
    const l = parse(filterHandXml(piano, "left", tools));
    expect(l.notes.map((x) => [x.midi, x.staff])).toEqual([[48, 0]]);
    expect(l.parts[0].staves).toBe(1);
    expect(filterHandXml(piano, "both", tools)).toBe(piano);
  });
});

describe("dịch giọng", () => {
  it("+2: Đô trưởng thành Rê trưởng, nốt lên 2 nửa cung", () => {
    const out = transposeXml(piano, 2, tools);
    expect(out).toContain("<fifths>2</fifths>");
    expect(parse(out).notes.map((x) => x.midi)).toEqual([66, 50]);
  });
  it("−2: Si giáng trưởng, viết theo dấu giáng", () => {
    const out = transposeXml(piano, -2, tools);
    expect(out).toContain("<fifths>-2</fifths>");
    expect(parse(out).notes.map((x) => x.midi)).toEqual([62, 46]);
    expect(out).toMatch(/<step>B<\/step><alter>-1<\/alter>/);
  });
});

describe("bản hiển thị", () => {
  it("thêm tên nốt Đô Rê Mi cho nốt cao nhất mỗi khuông, lời hát tím", () => {
    const withLyric = piano.replace("<type>whole</type><staff>1</staff>", "<type>whole</type><staff>1</staff><lyric number=\"1\"><text>la</text></lyric>");
    const out = displayXml(withLyric, { noteNames: true }, tools);
    expect(out).toContain(">Mi</text>");
    expect(out).toContain(">Đô</text>");
    expect(out).toContain('color="#8541a6"');
    expect(out).toContain('number="2"');
    expect(displayXml(withLyric, { lyrics: false }, tools)).not.toContain("<lyric");
  });
});
