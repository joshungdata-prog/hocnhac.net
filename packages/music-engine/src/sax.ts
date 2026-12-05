/**
 * Thế bấm Saxophone Alto E♭ đầy đủ (theo nốt viết, B♭3–F♯6), gồm phím octave, phím lòng bàn tay,
 * phím út và phím cạnh. Dùng cho hình sax tương tác và chế độ "Alto đọc bè Trumpet B♭".
 */

/** Các phím trên hình sax. */
export type SaxKey =
  | "oct" // phím octave (ngón cái trái)
  | "palmD" | "palmEb" | "palmF" // phím lòng bàn tay trái
  | "frontF" // phím F trước
  | "L1" | "bis" | "L2" | "L3" // tay trái: 1, Si♭ bis, 2, 3
  | "Gs" | "lowCs" | "lowB" | "lowBb" // út trái
  | "R1" | "R2" | "R3" // tay phải: 4, 5, 6
  | "lowEb" | "lowC" // út phải
  | "sideBb" | "sideC" | "sideE" | "highFs"; // phím cạnh tay phải

export const SAX_KEY_LABEL: Record<SaxKey, string> = {
  oct: "Octave", palmD: "Rê lòng tay", palmEb: "Mi♭ lòng tay", palmF: "Fa lòng tay", frontF: "Fa trước",
  L1: "Ngón 1", bis: "Si♭ bis", L2: "Ngón 2", L3: "Ngón 3",
  Gs: "Sol♯", lowCs: "Đô♯ trầm", lowB: "Si trầm", lowBb: "Si♭ trầm",
  R1: "Ngón 4", R2: "Ngón 5", R3: "Ngón 6", lowEb: "Mi♭ trầm", lowC: "Đô trầm",
  sideBb: "Si♭ cạnh", sideC: "Đô cạnh", sideE: "Mi cao cạnh", highFs: "Fa♯ cao",
};

export const ALTO_MIN = 58; // B♭3 viết
export const ALTO_MAX = 90; // F♯6 viết

const LOW: SaxKey[] = ["L1", "L2", "L3", "R1", "R2", "R3"];
/** Thế bấm chuẩn theo nốt viết của một quãng tám (D4…C♯5); quãng trên thêm phím octave. */
const MID: Record<number, SaxKey[]> = {
  62: LOW,
  63: [...LOW, "lowEb"],
  64: ["L1", "L2", "L3", "R1", "R2"],
  65: ["L1", "L2", "L3", "R1"],
  66: ["L1", "L2", "L3", "R2"],
  67: ["L1", "L2", "L3"],
  68: ["L1", "L2", "L3", "Gs"],
  69: ["L1", "L2"],
  70: ["L1", "bis"],
  71: ["L1"],
  72: ["L2"],
  73: [],
};

export const ALTO_FINGERINGS: Record<number, SaxKey[]> = (() => {
  const m: Record<number, SaxKey[]> = {
    58: [...LOW, "lowBb"],
    59: [...LOW, "lowB"],
    60: [...LOW, "lowC"],
    61: [...LOW, "lowC", "lowCs"],
  };
  for (const [k, v] of Object.entries(MID)) {
    m[+k] = v;
    m[+k + 12] = ["oct", ...v];
  }
  m[86] = ["oct", "palmD"];
  m[87] = ["oct", "palmD", "palmEb"];
  m[88] = ["oct", "palmD", "palmEb", "sideE"];
  m[89] = ["oct", "palmD", "palmEb", "palmF", "sideE"];
  m[90] = ["oct", "palmD", "palmEb", "palmF", "sideE", "highFs"];
  return m;
})();

/** Thế bấm Alto của một nốt viết; null nếu ngoài tầm. */
export function altoKeys(written: number | null): SaxKey[] | null {
  return written === null ? null : ALTO_FINGERINGS[written] ?? null;
}

/** Hai thế bấm trùng nhau (không kể thứ tự). */
export function sameKeys(a: readonly SaxKey[], b: readonly SaxKey[]): boolean {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every((k) => s.has(k));
}

export interface AltoReading {
  /** Nốt viết cho Alto sau khi quy đổi (và dời quãng tám nếu được phép). */
  written: number;
  keys: SaxKey[] | null;
  /** Nốt quy đổi nằm ngoài tầm Alto (trước khi dời quãng tám). */
  outOfRange: boolean;
  /** Số quãng tám đã dời (+1 lên, −1 xuống, 0 giữ nguyên). */
  octave: number;
}

/**
 * Alto E♭ đọc bè Trumpet B♭: nốt viết Alto = nốt viết Trumpet + 7 bán cung.
 * Ngoài tầm thì báo; nếu giáo viên cho phép thì dời quãng tám gần nhất vào tầm.
 */
export function altoReadsTrumpet(trumpetWritten: number, allowOctave = false): AltoReading {
  const w = trumpetWritten + 7;
  const outOfRange = w < ALTO_MIN || w > ALTO_MAX;
  if (!outOfRange || !allowOctave) return { written: w, keys: outOfRange ? null : altoKeys(w), outOfRange, octave: 0 };
  let o = 0;
  while (w + 12 * o < ALTO_MIN) o++;
  while (w + 12 * o > ALTO_MAX) o--;
  return { written: w + 12 * o, keys: altoKeys(w + 12 * o), outOfRange, octave: o };
}

/** Âm vang của bè Trumpet B♭ (dùng để phát và chấm micro): nốt viết − 2. */
export const trumpetSounding = (written: number) => written - 2;
