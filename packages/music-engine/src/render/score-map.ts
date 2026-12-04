import { PPQ, type CursorStep, type Score, type Timeline } from "../types";
import { stepIndexAt } from "../timeline";

/**
 * Bản đồ từ vị trí nhạc (tick) sang tọa độ màn hình, lập từ chính các nốt đã vẽ.
 * Tọa độ tính bằng px, gốc là góc trái-trên của vùng chứa bản nhạc.
 * Lập lại mỗi khi bản nhạc vẽ lại (phóng to, xoay, toàn màn hình).
 */
export interface ScoreLayout {
  /** Vị trí từng nốt đã vẽ theo id nốt của Score. */
  notes: Map<number, { x: number; y: number }>;
  /** Hệ thống khuông (một dòng nhạc) của từng ô nhịp. */
  measures: { x: number; width: number; system: number }[];
  systems: { top: number; bottom: number }[];
  /** Tọa độ x của mỗi bước con trỏ (cùng thứ tự với timeline.steps). */
  stepX: number[];
}

/** Một nốt đã vẽ, do lớp vẽ (OSMD) cung cấp. */
export interface DrawnNote {
  measure: number;
  /** Khuông toàn cục: các khuông của bè 0, rồi bè 1... */
  staff: number;
  /** Tick tính từ đầu ô nhịp. */
  relTick: number;
  x: number;
  y: number;
  rest: boolean;
}

export interface DrawnMeasure {
  measure: number;
  x: number;
  width: number;
  top: number;
  bottom: number;
}

/** Ghép nốt đã vẽ với nốt của Score theo (ô nhịp, khuông, thời điểm), rồi theo cao độ. */
export function buildScoreLayout(score: Score, tl: Timeline, drawn: DrawnNote[], measures: DrawnMeasure[]): ScoreLayout {
  const staffBase: number[] = [];
  let acc = 0;
  for (const p of score.parts) {
    staffBase.push(acc);
    acc += p.staves;
  }
  const key = (m: number, s: number, t: number) => `${m}:${s}:${Math.round(t)}`;

  const drawnBy = new Map<string, DrawnNote[]>();
  for (const d of drawn) {
    const k = key(d.measure, d.staff, d.relTick);
    const arr = drawnBy.get(k);
    if (arr) arr.push(d);
    else drawnBy.set(k, [d]);
  }
  const scoreBy = new Map<string, typeof score.notes>();
  for (const n of score.notes) {
    if (n.grace) continue;
    const m = score.measures[n.measure];
    const k = key(n.measure, staffBase[n.part] + n.staff, n.tick - m.startTick);
    const arr = scoreBy.get(k);
    if (arr) arr.push(n);
    else scoreBy.set(k, [n]);
  }

  const notes = new Map<number, { x: number; y: number }>();
  for (const [k, list] of scoreBy) {
    const d = drawnBy.get(k);
    if (!d?.length) continue;
    const pitched = list.filter((n) => !n.rest && n.midi !== null).sort((a, b) => (b.midi ?? 0) - (a.midi ?? 0));
    const rests = list.filter((n) => n.rest || n.midi === null);
    const dp = d.filter((x) => !x.rest).sort((a, b) => a.y - b.y);
    const dr = d.filter((x) => x.rest);
    pitched.forEach((n, i) => {
      const g = dp[Math.min(i, dp.length - 1)] ?? d[0];
      notes.set(n.id, { x: g.x, y: g.y });
    });
    rests.forEach((n, i) => {
      const g = dr[Math.min(i, dr.length - 1)] ?? d[0];
      notes.set(n.id, { x: g.x, y: g.y });
    });
  }

  // Gom ô nhịp thành dòng nhạc theo cạnh trên.
  const systems: { top: number; bottom: number }[] = [];
  const measureInfo: ScoreLayout["measures"] = [];
  const sorted = [...measures].sort((a, b) => a.measure - b.measure);
  for (const m of sorted) {
    let sys = systems.findIndex((s) => Math.abs(s.top - m.top) < 2);
    if (sys < 0) {
      systems.push({ top: m.top, bottom: m.bottom });
      sys = systems.length - 1;
    } else systems[sys].bottom = Math.max(systems[sys].bottom, m.bottom);
    measureInfo[m.measure] = { x: m.x, width: m.width, system: sys };
  }

  const stepX = tl.steps.map((st) => stepXFor(score, st, notes, measureInfo));
  return { notes, measures: measureInfo, systems, stepX };
}

function stepXFor(score: Score, st: CursorStep, notes: ScoreLayout["notes"], measures: ScoreLayout["measures"]): number {
  let x = Infinity;
  for (const id of st.noteIds) {
    const p = notes.get(id);
    if (p && p.x < x) x = p.x;
  }
  if (Number.isFinite(x)) return x;
  const m = score.measures[st.measure];
  const mi = measures[st.measure];
  if (!mi) return 0;
  return mi.x + (mi.width * (st.scoreTick - m.startTick)) / Math.max(1, m.durationTicks);
}

export interface PlayheadState {
  stepIndex: number;
  /** Vạch con trỏ. */
  cursor: { x: number; top: number; bottom: number } | null;
  /**
   * Viên bi: vị trí nốt giai điệu đang vang; resting = bè giai điệu đang nghỉ.
   * hop = tiến độ cú nảy sang nốt kế tiếp (0 = đang đứng trên nốt).
   */
  ball: Ball | null;
  /** Một viên bi cho mỗi làn (bè trên khuông), cùng thứ tự với timeline.lanes; null = làn đó không hiện. */
  balls: (Ball | null)[];
}

export interface Ball {
  x: number;
  y: number;
  resting: boolean;
  noteId: number | null;
  hop: number;
}

export interface PlayheadOptions {
  /** Viên bi nảy theo đường cong sang nốt kế tiếp ngay trước khi nốt đó vang (tắt khi giảm chuyển động). */
  hop?: boolean;
}

/**
 * Vị trí vạch và viên bi tại một tick. Vạch trượt đều giữa hai bước liên tiếp trên cùng một dòng;
 * viên bi đứng trên nốt giai điệu và chỉ đổi chỗ khi nốt kế tiếp bắt đầu.
 */
export function playheadAt(
  score: Score, tl: Timeline, layout: ScoreLayout, tick: number, last?: PlayheadState, opts: PlayheadOptions = {},
): PlayheadState {
  const i = stepIndexAt(tl, tick);
  if (i < 0) return { stepIndex: -1, cursor: null, ball: null, balls: tl.lanes.map(() => null) };
  const st = tl.steps[i];
  const mi = layout.measures[st.measure];
  if (!mi) return { stepIndex: i, cursor: null, ball: last?.ball ?? null, balls: last?.balls ?? tl.lanes.map(() => null) };
  const sys = layout.systems[mi.system];
  const x0 = layout.stepX[i];
  const next = tl.steps[i + 1];
  let x1: number;
  let t1: number;
  const sameRun = next && layout.measures[next.measure]?.system === mi.system && isContinuous(tl, st, next);
  if (sameRun && layout.stepX[i + 1] >= x0) {
    x1 = layout.stepX[i + 1];
    t1 = next.playTick;
  } else {
    // Bước cuối của dòng hoặc trước một lần nhảy: trượt tới cuối ô nhịp.
    const occ = tl.occurrences.find((o) => o.occurrenceId === st.occurrenceId);
    x1 = mi.x + mi.width - 4;
    t1 = occ ? occ.playTick + occ.durationTicks : st.playTick + PPQ;
  }
  const f = t1 > st.playTick ? Math.max(0, Math.min(1, (tick - st.playTick) / (t1 - st.playTick))) : 0;
  const cursor = { x: x0 + (x1 - x0) * f, top: sys.top, bottom: sys.bottom };

  let ball: PlayheadState["ball"] = null;
  if (st.melodyNoteId !== null) {
    const p = layout.notes.get(st.melodyNoteId);
    if (p) ball = { x: p.x, y: p.y, resting: false, noteId: st.melodyNoteId, hop: 0 };
    if (ball && opts.hop) ball = hopBall(tl, layout, i, tick, ball, mi.system, (s) => s.melodyNoteId);
  }
  if (!ball && last?.ball) ball = { ...last.ball, resting: true, hop: 0 };

  const balls = tl.lanes.map((_, lane): Ball | null => {
    const idOf = (s: CursorStep) => s.laneNoteIds[lane] ?? null;
    const id = idOf(st);
    if (id !== null) {
      const p = layout.notes.get(id);
      if (!p) return null;
      const b: Ball = { x: p.x, y: p.y, resting: false, noteId: id, hop: 0 };
      return opts.hop ? hopBall(tl, layout, i, tick, b, mi.system, idOf) : b;
    }
    // Làn đang nghỉ: viên bi mờ đứng ở nốt vừa vang nếu còn trong cùng ô nhịp, không thì ẩn.
    for (let k = i - 1; k >= 0 && k > i - 64 && tl.steps[k].occurrenceId === st.occurrenceId; k--) {
      const prev = idOf(tl.steps[k]);
      if (prev === null) continue;
      const p = layout.notes.get(prev);
      return p ? { x: p.x, y: p.y, resting: true, noteId: prev, hop: 0 } : null;
    }
    return null;
  });
  return { stepIndex: i, cursor, ball, balls };
}

/**
 * Cú nảy: trong khoảng cuối của nốt giai điệu hiện tại (tối đa nửa phách, tối đa 45% độ dài nốt),
 * viên bi bay theo đường vòng cung tới nốt kế tiếp, chạm đúng lúc nốt đó vang.
 * Không nảy khi nốt kế tiếp là dấu lặng, ở dòng khác, hoặc sau một lần nhảy (lặp lại, coda).
 */
function hopBall(
  tl: Timeline, layout: ScoreLayout, i: number, tick: number, ball: Ball, system: number,
  idOf: (s: CursorStep) => number | null,
): Ball {
  const steps = tl.steps;
  const id = idOf(steps[i]);
  let j = i + 1;
  while (j < steps.length && j < i + 64 && idOf(steps[j]) === id) j++;
  const next = steps[j];
  const nextId = next ? idOf(next) : null;
  if (!next || nextId === null || nextId === id) return ball;
  if (layout.measures[next.measure]?.system !== system) return ball;
  for (let k = i; k < j; k++) if (!isContinuous(tl, steps[k], steps[k + 1])) return ball;
  const to = layout.notes.get(nextId);
  // Không nảy ngược lại, hay khi viên bi còn đứng ở dòng trên (nốt ngân qua dòng).
  if (!to || to.x < ball.x || Math.abs(to.y - ball.y) > 120) return ball;
  let k = i;
  while (k > 0 && idOf(steps[k - 1]) === id) k--;
  const gap = next.playTick - steps[k].playTick;
  const hopTicks = Math.min(gap * 0.45, PPQ / 2);
  const start = next.playTick - hopTicks;
  if (hopTicks <= 0 || tick <= start) return ball;
  const f = Math.min(1, (tick - start) / hopTicks);
  const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
  const dist = Math.hypot(to.x - ball.x, to.y - ball.y);
  const lift = Math.min(22, 6 + dist * 0.22) * Math.sin(Math.PI * f);
  return { ...ball, x: ball.x + (to.x - ball.x) * e, y: ball.y + (to.y - ball.y) * e - lift, hop: f };
}

function isContinuous(tl: Timeline, a: CursorStep, b: CursorStep): boolean {
  if (a.occurrenceId === b.occurrenceId) return true;
  const ia = tl.occurrences.findIndex((o) => o.occurrenceId === a.occurrenceId);
  const ob = tl.occurrences[ia + 1];
  return !!ob && ob.occurrenceId === b.occurrenceId && ob.measure === tl.occurrences[ia].measure + 1;
}

/**
 * Bấm/chạm lên bản nhạc: tìm bước gần nhất trên dòng được bấm. Khi ô nhịp được phát nhiều
 * lần (lặp lại), chọn lần gần vị trí đang phát nhất.
 */
export function hitTest(tl: Timeline, layout: ScoreLayout, x: number, y: number, currentTick: number): number | null {
  if (!layout.systems.length) return null;
  let sys = layout.systems.findIndex((s) => y >= s.top - 20 && y <= s.bottom + 20);
  if (sys < 0) {
    let best = Infinity;
    layout.systems.forEach((s, i) => {
      const d = Math.min(Math.abs(y - s.top), Math.abs(y - s.bottom));
      if (d < best) {
        best = d;
        sys = i;
      }
    });
  }
  let bestX = Infinity;
  let target: { measure: number; scoreTick: number } | null = null;
  tl.steps.forEach((st, i) => {
    if (layout.measures[st.measure]?.system !== sys) return;
    const d = Math.abs(layout.stepX[i] - x);
    if (d < bestX) {
      bestX = d;
      target = { measure: st.measure, scoreTick: st.scoreTick };
    }
  });
  if (!target) return null;
  const t = target as { measure: number; scoreTick: number };
  let pick: number | null = null;
  let dist = Infinity;
  for (const st of tl.steps) {
    if (st.measure !== t.measure || st.scoreTick !== t.scoreTick) continue;
    const d = Math.abs(st.playTick - currentTick);
    if (d < dist) {
      dist = d;
      pick = st.playTick;
    }
  }
  return pick;
}
