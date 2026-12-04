/**
 * Quyền Media Library (phương án mục 5). Hàm thuần: mặc định từ chối, cấp gần thắng cấp xa,
 * "chặn" thắng "cho phép" ở cùng cấp. Học viên không vào thư viện (chỉ lấy file qua bài học).
 */

export const FLAGS = {
  view: 1,
  preview: 2,
  listen: 4,
  useInLesson: 8,
  useInCourse: 16,
  download: 32,
  print: 64,
  editMeta: 128,
  createVersion: 256,
  replaceFile: 512,
  manageSubfolders: 1024,
  reshare: 2048,
  unlink: 4096,
} as const;
export type Action = keyof typeof FLAGS | "delete" | "purge" | "restore";
export const ALL_FLAGS = Object.values(FLAGS).reduce((a, b) => a | b, 0);
/** Gói hay dùng khi chia sẻ: xem, nghe, dùng trong bài (không tải gốc, không sửa). */
export const PRESET_USE = FLAGS.view | FLAGS.preview | FLAGS.listen | FLAGS.useInLesson | FLAGS.useInCourse;

export interface PermUser {
  id: string;
  role: string; // admin | teacher | student
  active: boolean;
  groups?: string[];
  modules?: string[];
}

export interface PermShare {
  resourceType: "asset" | "folder" | "library" | "collection";
  resourceId: string;
  granteeType: "user" | "group" | "module" | "all_teachers" | "public";
  granteeId: string | null;
  flags: number;
  deny: boolean;
}

export interface PermResource {
  id: string;
  ownerId: string | null;
  libraryId: string;
  /** Thư mục chứa, từ gần tới xa (thư mục trực tiếp trước). Một tài nguyên ở nhiều thư mục: xét mọi chuỗi. */
  folderChains: string[][];
  visibility: "private" | "public";
  status: string;
  deleted: boolean;
}

export interface Decision {
  allowed: boolean;
  reason: string;
}

const allow = (reason: string): Decision => ({ allowed: true, reason });
const deny = (reason: string): Decision => ({ allowed: false, reason });

function applies(s: PermShare, u: PermUser | null): boolean {
  switch (s.granteeType) {
    case "public":
      return true;
    case "all_teachers":
      return !!u && u.role === "teacher";
    case "user":
      return !!u && s.granteeId === u.id;
    case "group":
      return !!u && !!s.granteeId && (u.groups ?? []).includes(s.granteeId);
    case "module":
      return !!u && u.role === "teacher" && !!s.granteeId && (u.modules ?? []).includes(s.granteeId);
  }
}

/** Kết luận ở một cấp: "deny" | "allow" | null (không có ý kiến, xét cấp xa hơn). */
function levelVerdict(shares: PermShare[], type: PermShare["resourceType"], id: string, u: PermUser | null, flag: number) {
  let ok = false;
  for (const s of shares) {
    if (s.resourceType !== type || s.resourceId !== id || !(s.flags & flag) || !applies(s, u)) continue;
    if (s.deny) return "deny" as const;
    ok = true;
  }
  return ok ? ("allow" as const) : null;
}

/** Quyền theo chia sẻ: tài nguyên → thư mục gần → xa → thư viện. */
export function sharedFlagAllowed(r: PermResource, u: PermUser | null, shares: PermShare[], flag: number): boolean {
  const own = levelVerdict(shares, "asset", r.id, u, flag);
  if (own) return own === "allow";
  const chains = r.folderChains.length ? r.folderChains : [[]];
  let granted = false;
  for (const chain of chains) {
    let v: "allow" | "deny" | null = null;
    for (const f of chain) {
      v = levelVerdict(shares, "folder", f, u, flag);
      if (v) break;
    }
    v ??= levelVerdict(shares, "library", r.libraryId, u, flag);
    if (v === "deny") return false;
    if (v === "allow") granted = true;
  }
  return granted;
}

export function decide(u: PermUser | null, action: Action, r: PermResource, shares: PermShare[]): Decision {
  const isAdmin = !!u && u.active && u.role === "admin";
  const isOwner = !!u && u.active && !!r.ownerId && r.ownerId === u.id;
  if (action === "purge") return isAdmin ? allow("admin") : deny("Chỉ Admin 1 được xóa vĩnh viễn");
  if (r.deleted) {
    if (action === "restore" || action === "view" || action === "preview") return isAdmin || isOwner ? allow(isAdmin ? "admin" : "owner") : deny("Đã ở thùng rác");
    return deny("Đã ở thùng rác");
  }
  if (action === "restore") return deny("Không ở thùng rác");
  const flag = action === "delete" ? FLAGS.unlink : FLAGS[action];
  if (!u) {
    const viewing = flag === FLAGS.view || flag === FLAGS.preview || flag === FLAGS.listen;
    return viewing && r.visibility === "public" && r.status === "approved" ? allow("public") : deny("Cần đăng nhập");
  }
  if (!u.active) return deny("Tài khoản bị khóa");
  if (isAdmin) return allow("admin");
  if (isOwner) return allow("owner");
  if (u.role !== "teacher") return deny("Học viên chỉ dùng tài nguyên qua bài học");
  if (action === "delete") return deny("Chỉ chủ sở hữu được xóa");
  if (r.visibility === "public" && r.status === "approved" && (flag === FLAGS.view || flag === FLAGS.preview || flag === FLAGS.listen)) return allow("public");
  return sharedFlagAllowed(r, u, shares, flag) ? allow("share") : deny("Không có quyền");
}

/** Không chia sẻ được quyền mình không có (cờ "chia sẻ tiếp" là cờ riêng). */
export function canGrant(u: PermUser, r: PermResource, shares: PermShare[], flags: number): boolean {
  if (decide(u, "view", r, shares).reason === "admin" || decide(u, "view", r, shares).reason === "owner") return true;
  if (!decide(u, "reshare", r, shares).allowed) return false;
  for (const f of Object.values(FLAGS)) if (flags & f && !sharedFlagAllowed(r, u, shares, f)) return false;
  return true;
}
