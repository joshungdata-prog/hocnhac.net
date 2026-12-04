/**
 * Đọc nhanh thông tin bản nhạc từ MusicXML (không cần DOM, chạy được trên server):
 * tên bài, tác giả, bè, số khuông, giọng, nhịp, tempo, số ô nhịp. Dùng khi tải file lên thư viện.
 */
export interface ScorePartMeta { index: number; id: string; name: string; instrument: string | null; staves: number; voices: number[] }
export interface ScoreMeta {
  title: string | null; subtitle: string | null; composer: string | null; lyricist: string | null; arranger: string | null;
  parts: ScorePartMeta[]; keyFifths: number | null; keyMode: string | null; time: string | null; tempo: number | null; measures: number;
}

const decode = (s: string) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();

const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) || null : null;
};

/** "keyboard.piano.grand" → "Piano", "voice.alto" → "Alto", "brass.trumpet.bflat" → "Trumpet". */
function soundName(sound: string | null): string | null {
  if (!sound) return null;
  const parts = sound.split(".");
  const pick = parts[0] === "voice" ? parts[1] ?? "voice" : parts[1] ?? parts[0];
  return pick ? pick.charAt(0).toUpperCase() + pick.slice(1) : null;
}

export function scoreMetadata(xml: string): ScoreMeta {
  const creators: Record<string, string> = {};
  for (const m of xml.matchAll(/<creator(?:\s+type\s*=\s*"([^"]*)")?[^>]*>([\s\S]*?)<\/creator>/g)) {
    const k = (m[1] || "composer").toLowerCase();
    creators[k] ??= decode(m[2]);
  }
  const credit = (type: string) => {
    for (const m of xml.matchAll(/<credit\b[^>]*>([\s\S]*?)<\/credit>/g)) {
      if (new RegExp(`<credit-type>\\s*${type}\\s*</credit-type>`).test(m[1])) return tag(m[1], "credit-words");
    }
    return null;
  };
  const partList = xml.match(/<part-list\b[^>]*>([\s\S]*?)<\/part-list>/)?.[1] ?? "";
  const parts: ScorePartMeta[] = [];
  for (const m of partList.matchAll(/<score-part\b[^>]*\bid\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/score-part>/g)) {
    const body = m[2];
    const partXml = xml.match(new RegExp(`<part\\b[^>]*\\bid\\s*=\\s*"${m[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>([\\s\\S]*?)</part>`))?.[1] ?? "";
    const staves = Math.max(1, ...[...partXml.matchAll(/<staves>\s*(\d+)\s*<\/staves>/g)].map((x) => Number(x[1])));
    const voices = [...new Set([...partXml.matchAll(/<voice>\s*(\d+)\s*<\/voice>/g)].map((x) => Number(x[1])))].sort((a, b) => a - b);
    const instrument = tag(body, "instrument-name") || soundName(tag(body, "instrument-sound"));
    parts.push({
      index: parts.length, id: m[1], name: tag(body, "part-name") || tag(body, "part-abbreviation") || (instrument ? `${instrument} ${parts.length + 1}` : `Bè ${parts.length + 1}`),
      instrument, staves, voices,
    });
  }
  const firstPart = xml.match(/<part\b[^>]*>([\s\S]*?)<\/part>/)?.[1] ?? "";
  const fifths = firstPart.match(/<fifths>\s*(-?\d+)\s*<\/fifths>/);
  const beats = firstPart.match(/<beats>\s*([\d+]+)\s*<\/beats>\s*<beat-type>\s*(\d+)\s*<\/beat-type>/);
  const tempo = firstPart.match(/<sound\b[^>]*\btempo\s*=\s*"([\d.]+)"/) ?? firstPart.match(/<per-minute>\s*([\d.]+)\s*<\/per-minute>/);
  return {
    title: tag(xml, "work-title") || tag(xml, "movement-title") || credit("title"),
    subtitle: credit("subtitle"),
    composer: creators.composer || credit("composer"),
    lyricist: creators.lyricist || creators.poet || credit("lyricist"),
    arranger: creators.arranger || credit("arranger"),
    parts,
    keyFifths: fifths ? Number(fifths[1]) : null,
    keyMode: tag(firstPart, "mode"),
    time: beats ? `${beats[1]}/${beats[2]}` : null,
    tempo: tempo ? Math.round(Number(tempo[1])) : null,
    measures: (firstPart.match(/<measure\b/g) ?? []).length,
  };
}
