/**
 * Công cụ chuyển dữ liệu V10.14F → MySQL.
 *   npm run migrate:dry   -- --data /đường/dẫn/data [--report thư-mục]
 *   npm run migrate:apply -- --data /đường/dẫn/data   (cần DATABASE_URL, bảng đã tạo bằng npm run db:push)
 * Dry-run không ghi CSDL. Apply chạy trong một transaction, idempotent (chạy lại không nhân đôi).
 * Báo cáo chỉ chứa số lượng, ID và lý do; không ghi tên, điện thoại hay mật khẩu.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildPlan, loadSource, reconcile, SKIPPED_FILES } from "./transform";
import { applyPlan } from "./apply";

function arg(name: string, fallback?: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const dataDir = arg("data", process.env.LEGACY_DATA_DIR);
  if (!dataDir) throw new Error("Cần --data <thư mục data/> hoặc biến LEGACY_DATA_DIR");
  const reportDir = resolve(arg("report", "migration-reports")!);

  const src = loadSource(resolve(dataDir));
  const plan = buildPlan(src);
  const recon = reconcile(plan);
  const ok = recon.every((r) => r.explained);

  const reasons: Record<string, number> = {};
  for (const x of plan.quarantine) reasons[`${x.sourceFile}: ${x.reason.replace(/\(.*\)/, "(…)")}`] = (reasons[`${x.sourceFile}: ${x.reason.replace(/\(.*\)/, "(…)")}`] ?? 0) + 1;

  let applied: Record<string, number> | null = null;
  if (apply) {
    if (!ok) throw new Error("Đối soát chưa khớp, không ghi CSDL.");
    applied = await applyPlan(plan, src.checksums);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const report = {
    mode: apply ? "apply" : "dry-run", at: new Date().toISOString(), sourceChecksums: src.checksums,
    missingFiles: src.missing, unknownFiles: src.unknown, skippedFiles: SKIPPED_FILES,
    reconciliation: recon, allExplained: ok, quarantineByReason: reasons,
    quarantineKeys: plan.quarantine.map((x) => ({ file: x.sourceFile, key: x.sourceKey, reason: x.reason })),
    notes: plan.notes, applied,
  };
  mkdirSync(reportDir, { recursive: true });
  const jsonPath = join(reportDir, `migration-${report.mode}-${stamp}.json`);
  writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  console.log(`\n== Đối soát (${report.mode}) ==`);
  console.table(recon.map((r) => ({ file: r.file, nguon: r.source, chuyen: r.migrated, cach_ly: r.quarantined, khop: r.explained ? "OK" : "LỆCH" })));
  console.log("Cách ly theo lý do:", reasons);
  for (const n of plan.notes) console.log("-", n);
  if (src.unknown.length) console.log("File JSON chưa được xử lý:", src.unknown);
  if (applied) console.log("Đã ghi vào CSDL:", applied);
  console.log(`Báo cáo: ${jsonPath}`);
  if (!ok) process.exitCode = 2;
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
