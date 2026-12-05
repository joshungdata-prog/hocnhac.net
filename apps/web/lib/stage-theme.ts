/**
 * Nền khung nhạc cụ theo mùa (khung hình kèn trong bài học). Admin chọn một lần cho cả web.
 * Lưu ở site_documents "stage_theme.json" = { theme, updated_at, updated_by }. Mặc định: trong suốt.
 */
import { eq, sql } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit } from "@/lib/library/access";
import { LibError } from "@/lib/library/ops";
import type { PermUser } from "@/lib/library/permissions";
import { STAGE_THEMES, type StageTheme } from "@/lib/stage-themes";

const KEY = "stage_theme.json";
const D = schema.siteDocuments;

const valid = (v: unknown): StageTheme => (STAGE_THEMES.some((t) => t.key === v) ? (v as StageTheme) : "none");

export async function getStageTheme(): Promise<StageTheme> {
  try {
    const [row] = await getDb().select().from(D).where(eq(D.key, KEY));
    const v = typeof row?.value === "string" ? JSON.parse(row.value) : row?.value;
    return valid((v as { theme?: unknown } | undefined)?.theme);
  } catch {
    return "none";
  }
}

export async function setStageTheme(u: PermUser, theme: unknown) {
  if (u.role !== "admin" || !u.active) throw new LibError(403, "Chỉ admin được đổi nền.");
  if (!STAGE_THEMES.some((t) => t.key === theme)) throw new LibError(400, "Nền không hợp lệ.");
  const before = await getStageTheme();
  const doc = { theme, updated_at: new Date().toISOString(), updated_by: u.id };
  const [row] = await getDb().select().from(D).where(eq(D.key, KEY));
  if (row) await getDb().update(D).set({ value: doc, updatedAt: sql`UTC_TIMESTAMP()` as unknown as string }).where(eq(D.key, KEY));
  else await getDb().insert(D).values({ key: KEY, value: doc, updatedAt: sql`UTC_TIMESTAMP()` as unknown as string });
  await audit(u.id, "site.stage_theme", "site", KEY, { theme: before }, { theme });
  return { theme };
}
