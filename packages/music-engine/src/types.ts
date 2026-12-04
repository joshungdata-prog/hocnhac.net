/** Số tick cho một phách đen. Mọi vị trí trong engine tính bằng tick nguyên. */
export const PPQ = 960;

export interface TimeSignature {
  beats: number;
  beatType: number;
}

export type EndingType = "start" | "stop" | "discontinue";

export interface Ending {
  /** Các lần lặp dùng volta này, ví dụ [1] hoặc [1, 2]. */
  numbers: number[];
  /** Ô nhịp mở volta. */
  start: boolean;
  /** Ô nhịp đóng volta (stop hoặc discontinue). */
  end: boolean;
}

export interface Measure {
  /** Vị trí 0..n-1 trong bản viết. */
  index: number;
  /** Số ô nhịp in trên bản nhạc (thuộc tính number), có thể là "0" với ô đầu. */
  number: string;
  /** Tick bắt đầu trong bản viết (chưa trải lặp). */
  startTick: number;
  durationTicks: number;
  timeSignature: TimeSignature;
  /** Ô thiếu phách (implicit="yes"), thường là ô đầu. */
  implicit: boolean;
  repeatForward: boolean;
  repeatBackward: boolean;
  /** Số lần chơi đoạn lặp (mặc định 2). */
  repeatTimes: number;
  ending: Ending | null;
  segno: boolean;
  coda: boolean;
  toCoda: boolean;
  daCapo: boolean;
  dalSegno: boolean;
  fine: boolean;
  /** Lời "D.S./D.C. al Coda" trong ô này. */
  jumpToCoda: boolean;
  /** Lời "D.S./D.C. al Fine" trong ô này. */
  jumpToFine: boolean;
  /** Các lượt lặp được chơi ô này (volta), rỗng nếu ô không thuộc volta. */
  endingNumbers: number[];
}

export interface Part {
  id: string;
  name: string;
  staves: number;
  /** Nhạc cụ khai báo trong part-list (bản trống: mỗi tiếng trống một nhạc cụ). */
  instruments?: { id: string; name: string; midiUnpitched: number | null }[];
  /** Chuyển giọng của bè (nửa cung, nốt viết → âm thực), lấy theo <transpose> đầu tiên. */
  transpose?: number;
  /** Số chương trình General MIDI (1…128) khai báo trong part-list, nếu có. */
  midiProgram?: number | null;
}

/** Khóa nhạc của một khuông. */
export interface Clef {
  /** G, F, C, percussion, TAB… */
  sign: string;
  /** Dòng kẻ đặt khóa, tính từ dưới lên (1..5). */
  line: number;
  /** Dịch quãng tám (clef-octave-change), ví dụ -1 với khóa Sol 8vb. */
  octaveChange: number;
}

export interface Note {
  /** Chỉ số ổn định trong bản viết, theo thứ tự đọc file. */
  id: number;
  part: number;
  /** Khuông trong bè, tính từ 0. */
  staff: number;
  voice: string;
  measure: number;
  /** Tick bắt đầu trong bản viết. */
  tick: number;
  /** Trường độ viết (tick). Nốt hoa mỹ có trường độ 0. */
  durationTicks: number;
  rest: boolean;
  /** Số MIDI, null với dấu lặng hoặc nốt không cao độ. */
  midi: number | null;
  chord: boolean;
  grace: boolean;
  tieStart: boolean;
  tieStop: boolean;
  /** Số ngón tay ghi trong XML, nếu có. */
  fingering: string | null;
  /** Vị trí viết trên khuông: bậc C..B và quãng tám (dấu lặng lấy display-step nếu có). */
  step: string | null;
  octave: number | null;
  /** Kiểu nốt viết: whole, half, quarter, eighth, 16th…; null nếu file không ghi. */
  noteType: string | null;
  dots: number;
  /** Dấu hóa in trên bản nhạc (sharp, flat, natural…), null nếu không in. */
  accidental: string | null;
  /** Hướng đuôi nốt ghi trong file. */
  stem: "up" | "down" | null;
  /** Dấu nối đuôi cấp 1: begin / continue / end / forward hook / backward hook. */
  beam: string | null;
  /** Khóa nhạc của khuông tại nốt này. */
  clef: Clef;
  /** Hóa biểu (số dấu thăng dương, giáng âm) tại nốt này. */
  keyFifths: number;
  /** Nốt không cao độ (bộ gõ). */
  unpitched?: boolean;
  /** id nhạc cụ (<instrument id>) của nốt, dùng cho bản trống. */
  instrument?: string | null;
  /** Kiểu đầu nốt (x, normal, circle-x…). */
  notehead?: string | null;
  /** Nhạc cụ chuyển giọng (<transpose>): âm thực = midi (nốt viết) + transpose nửa cung. */
  transpose?: number;
}

export interface TempoMark {
  /** Tick trong bản viết. */
  tick: number;
  /** Số phách đen mỗi phút. */
  bpm: number;
}

export interface Score {
  title: string;
  parts: Part[];
  measures: Measure[];
  notes: Note[];
  tempos: TempoMark[];
  /** Tổng độ dài bản viết (tick). */
  durationTicks: number;
}

/** Một lần đi qua một ô nhịp khi phát. */
export interface MeasureOccurrence {
  measure: number;
  /** Lần thứ mấy ô nhịp này được phát (1, 2, ...). */
  pass: number;
  /** Mã duy nhất, ví dụ "m4#2". */
  occurrenceId: string;
  /** Tick bắt đầu trên trục phát (đã trải lặp). */
  playTick: number;
  durationTicks: number;
}

export interface PlayNote {
  noteId: number;
  part: number;
  staff: number;
  voice: string;
  midi: number;
  /** Tick bắt đầu trên trục phát. */
  playTick: number;
  /** Trường độ âm thanh (đã nối dây liên). */
  durationTicks: number;
  grace: boolean;
  occurrenceId: string;
}

/** Một thời điểm con trỏ dừng: mọi nốt/dấu lặng bắt đầu cùng tick phát. */
export interface CursorStep {
  playTick: number;
  measure: number;
  occurrenceId: string;
  /** Tick trong bản viết, dùng để tìm vị trí trên bản nhạc đã vẽ. */
  scoreTick: number;
  noteIds: number[];
  /** Nốt giai điệu (cho viên bi), null khi bè được chọn đang nghỉ. */
  melodyNoteId: number | null;
  /** Nốt đang vang của từng làn (cùng thứ tự với timeline.lanes), null khi làn đó nghỉ. */
  laneNoteIds: (number | null)[];
}

/** Một làn cho viên bi: một bè (voice) trên một khuông của một phần. */
export interface Lane {
  part: number;
  staff: number;
  voice: string;
}

export interface TempoSegment {
  playTick: number;
  bpm: number;
  /** Giây tại playTick, ở hệ số tempo 1. */
  seconds: number;
}

export interface Timeline {
  occurrences: MeasureOccurrence[];
  notes: PlayNote[];
  steps: CursorStep[];
  /** Các làn có nốt, theo thứ tự phần → khuông → bè. Mỗi làn có một viên bi riêng. */
  lanes: Lane[];
  tempo: TempoSegment[];
  durationTicks: number;
}
