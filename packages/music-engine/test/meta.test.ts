import { describe, expect, it } from "vitest";
import { scoreMetadata } from "../src/meta";

const xml = `<?xml version="1.0"?><score-partwise version="4.0">
<work><work-title>Cao Cung L&#234;n</work-title></work>
<identification><creator type="composer">Hải Linh</creator><creator type="lyricist">Thơ &amp; Lời</creator></identification>
<part-list>
 <score-part id="P1"><part-name>Soprano</part-name><score-instrument id="P1-I1"><instrument-name>Voice</instrument-name></score-instrument></score-part>
 <score-part id="P2"><part-name>Piano</part-name></score-part>
</part-list>
<part id="P1"><measure number="1"><attributes><key><fifths>-2</fifths><mode>major</mode></key><time><beats>3</beats><beat-type>4</beat-type></time></attributes>
<direction><sound tempo="72"/></direction><note><voice>1</voice></note></measure><measure number="2"><note><voice>1</voice></note></measure></part>
<part id="P2"><measure number="1"><attributes><staves>2</staves></attributes><note><voice>1</voice></note><note><voice>5</voice></note></measure><measure number="2"/></part>
</score-partwise>`;

describe("scoreMetadata", () => {
  it("đọc tên bài, tác giả, giọng, nhịp, tempo, số ô", () => {
    const m = scoreMetadata(xml);
    expect(m.title).toBe("Cao Cung Lên");
    expect(m.composer).toBe("Hải Linh");
    expect(m.lyricist).toBe("Thơ & Lời");
    expect(m.keyFifths).toBe(-2);
    expect(m.keyMode).toBe("major");
    expect(m.time).toBe("3/4");
    expect(m.tempo).toBe(72);
    expect(m.measures).toBe(2);
  });
  it("liệt kê bè, số khuông và giọng", () => {
    const { parts } = scoreMetadata(xml);
    expect(parts.map((p) => p.name)).toEqual(["Soprano", "Piano"]);
    expect(parts[0]).toMatchObject({ id: "P1", instrument: "Voice", staves: 1, voices: [1] });
    expect(parts[1]).toMatchObject({ staves: 2, voices: [1, 5] });
  });
  it("bè không có tên thì lấy tên nhạc cụ từ instrument-sound", () => {
    const m = scoreMetadata(`<part-list><score-part id="P1"><part-name></part-name><score-instrument id="i"><instrument-name></instrument-name><instrument-sound>keyboard.piano.grand</instrument-sound></score-instrument></score-part></part-list><part id="P1"></part>`);
    expect(m.parts[0]).toMatchObject({ name: "Piano 1", instrument: "Piano" });
  });
  it("chịu được file thiếu thông tin", () => {
    const m = scoreMetadata("<score-partwise/>");
    expect(m).toMatchObject({ title: null, parts: [], measures: 0 });
  });
});
