/**
 * Nền khung nhạc cụ theo mùa (khung hình kèn trong bài học). Admin chọn một lần cho cả web.
 * Lưu ở site_documents "stage_theme.json" = { theme, fx, updated_at, updated_by }. Mặc định: trong suốt.
 * fx: các hiệu ứng động nhẹ phủ lên nền tĩnh (tuyết, sao, mây, ánh đèn); chưa lưu thì dùng gợi ý theo nền.
 */
import { eq, sql } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit } from "@/lib/library/access";
import { LibError } from "@/lib/library/ops";
import type { PermUser } from "@/lib/library/permissions";
import { cleanFx, DEFAULT_FX, isStageTheme, STAGE_FX, type StageFx, type StageTheme } from "@/lib/stage-themes";

const KEY = "stage_theme.json";
const D = schema.siteDocuments;

export interface StageSettings {
  theme: StageTheme;
  fx: StageFx[];
}

export async function getStageSettings(): Promise<StageSettings> {
  try {
    const [row] = await getDb().select().from(D).where(eq(D.key, KEY));
    const v = (typeof row?.value === "string" ? JSON.parse(row.value) : row?.value) as { theme?: unknown; fx?: unknown } | undefined;
    const theme = isStageTheme(v?.theme) ? v.theme : "none";
    return { theme, fx: theme === "none" ? [] : cleanFx(v?.fx) ?? DEFAULT_FX[theme] };
  } catch {
    return { theme: "none", fx: [] };
  }
}

export async function getStageTheme(): Promise<StageTheme> {
  return (await getStageSettings()).theme;
}

export async function setStageTheme(u: PermUser, theme: unknown, fxIn?: unknown) {
  if (u.role !== "admin" || !u.active) throw new LibError(403, "Chỉ admin được đổi nền.");
  if (!isStageTheme(theme)) throw new LibError(400, "Nền không hợp lệ.");
  const fx = fxIn === undefined ? DEFAULT_FX[theme] : cleanFx(fxIn);
  if (!fx || (Array.isArray(fxIn) && fxIn.some((k) => !STAGE_FX.some((f) => f.key === k)))) throw new LibError(400, "Hiệu ứng không hợp lệ.");
  const before = await getStageSettings();
  const doc = { theme, fx, updated_at: new Date().toISOString(), updated_by: u.id };
  const [row] = await getDb().select().from(D).where(eq(D.key, KEY));
  if (row) await getDb().update(D).set({ value: doc, updatedAt: sql`UTC_TIMESTAMP()` as unknown as string }).where(eq(D.key, KEY));
  else await getDb().insert(D).values({ key: KEY, value: doc, updatedAt: sql`UTC_TIMESTAMP()` as unknown as string });
  await audit(u.id, "site.stage_theme", "site", KEY, { theme: before.theme, fx: before.fx }, { theme, fx });
  return { theme, fx };
}
