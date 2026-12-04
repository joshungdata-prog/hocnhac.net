/**
 * Music Media Library (đặc tả docs/specs/MEDIA-LIBRARY-SPEC.md, phương án đã gửi chủ dự án 04/12/2026).
 * Chỉ THÊM bảng mới; không sửa bảng cũ (media, media_folders, lessons…) để luôn quay lại được.
 * Một file vật lý (storage_objects) có thể được nhiều tài nguyên logic (media_assets) dùng chung.
 */
import {
  mysqlTable, varchar, text, int, boolean, datetime, json, primaryKey, index, uniqueIndex, bigint,
} from "drizzle-orm/mysql-core";

const id = (name = "id") => varchar(name, { length: 64 });
const ts = (name: string) => datetime(name, { mode: "string" });

/** File vật lý. provider: legacy-hostinger (uploads/ cũ, giữ nguyên chỗ) | local (STORAGE_ROOT) | s3. */
export const storageObjects = mysqlTable("storage_objects", {
  id: id().primaryKey(),
  provider: varchar("provider", { length: 20 }).notNull(),
  objectKey: varchar("object_key", { length: 500 }).notNull(),
  sha256: varchar("sha256", { length: 64 }),
  size: bigint("size", { mode: "number" }),
  mime: varchar("mime", { length: 120 }),
  ext: varchar("ext", { length: 12 }),
  /** Thiếu file trên đĩa lúc kiểm kê. */
  missing: boolean("missing").notNull().default(false),
  createdAt: ts("created_at").notNull(),
}, (t) => [uniqueIndex("so_key_uq").on(t.provider, t.objectKey), index("so_sha_idx").on(t.sha256)]);

/** Thư viện: một thư viện chung (common) và một thư viện cá nhân (personal) cho mỗi Admin/giáo viên. */
export const libraries = mysqlTable("libraries", {
  id: id().primaryKey(),
  kind: varchar("kind", { length: 20 }).notNull(),
  ownerId: id("owner_id"),
  name: varchar("name", { length: 190 }).notNull(),
  createdAt: ts("created_at").notNull(),
}, (t) => [index("lib_owner_idx").on(t.ownerId)]);

export const libraryFolders = mysqlTable("library_folders", {
  id: id().primaryKey(),
  libraryId: id("library_id").notNull(),
  parentId: id("parent_id"),
  name: varchar("name", { length: 255 }).notNull(),
  sortOrder: int("sort_order").notNull().default(0),
  ownerId: id("owner_id"),
  legacyFolderId: id("legacy_folder_id"),
  createdAt: ts("created_at").notNull(),
  deletedAt: ts("deleted_at"),
}, (t) => [index("lf_lib_idx").on(t.libraryId, t.parentId), uniqueIndex("lf_legacy_uq").on(t.legacyFolderId)]);

/** Tài nguyên logic. ID của 210 media cũ giữ nguyên. */
export const mediaAssets = mysqlTable("media_assets", {
  id: id().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  originalName: varchar("original_name", { length: 255 }),
  kind: varchar("kind", { length: 20 }).notNull(), // score | pdf | audio | video | image | document | midi | other
  ext: varchar("ext", { length: 12 }),
  storageObjectId: id("storage_object_id").notNull(),
  libraryId: id("library_id").notNull(),
  ownerId: id("owner_id"),
  arrangementId: id("arrangement_id"),
  /** draft | pending | approved | rejected */
  status: varchar("status", { length: 20 }).notNull().default("approved"),
  /** private | public (chia sẻ chi tiết nằm ở resource_shares) */
  visibility: varchar("visibility", { length: 20 }).notNull().default("private"),
  commercial: varchar("commercial", { length: 20 }).notNull().default("free"),
  license: text("license"),
  /** Đã bỏ dấu, viết thường: tìm "cao cung len" ra "Cao Cung Lên". */
  searchText: text("search_text"),
  metadata: json("metadata"),
  /** Chờ phân loại: file mới, thiếu thông tin, nghi trùng… */
  needsReview: varchar("needs_review", { length: 40 }),
  legacyMediaId: id("legacy_media_id"),
  createdBy: id("created_by"),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at"),
  deletedAt: ts("deleted_at"),
  deletedBy: id("deleted_by"),
}, (t) => [
  index("ma_owner_idx").on(t.ownerId),
  index("ma_lib_idx").on(t.libraryId),
  index("ma_obj_idx").on(t.storageObjectId),
  index("ma_kind_idx").on(t.kind),
  index("ma_deleted_idx").on(t.deletedAt),
]);

export const assetVersions = mysqlTable("asset_versions", {
  id: id().primaryKey(),
  assetId: id("asset_id").notNull(),
  storageObjectId: id("storage_object_id").notNull(),
  versionNo: int("version_no").notNull(),
  note: varchar("note", { length: 255 }),
  createdBy: id("created_by"),
  createdAt: ts("created_at").notNull(),
}, (t) => [uniqueIndex("av_uq").on(t.assetId, t.versionNo)]);

/** Các bè đọc được từ MusicXML: phục vụ chọn bè hiển thị/phát/luyện theo bài học. */
export const assetParts = mysqlTable("asset_parts", {
  assetId: id("asset_id").notNull(),
  partIndex: int("part_index").notNull(),
  partId: varchar("part_id", { length: 64 }),
  name: varchar("name", { length: 190 }),
  instrument: varchar("instrument", { length: 190 }),
  staves: int("staves").notNull().default(1),
  voices: json("voices"),
}, (t) => [primaryKey({ columns: [t.assetId, t.partIndex] })]);

export const works = mysqlTable("works", {
  id: id().primaryKey(),
  code: varchar("code", { length: 40 }),
  title: varchar("title", { length: 255 }).notNull(),
  altTitles: json("alt_titles"),
  composer: varchar("composer", { length: 190 }),
  lyricist: varchar("lyricist", { length: 190 }),
  /** Chỉ đặt tay, có người xác nhận (không suy từ lời ca). */
  liturgicalUse: boolean("liturgical_use"),
  searchText: text("search_text"),
  metadata: json("metadata"),
  ownerId: id("owner_id"),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at"),
  deletedAt: ts("deleted_at"),
}, (t) => [uniqueIndex("works_code_uq").on(t.code)]);

export const arrangements = mysqlTable("arrangements", {
  id: id().primaryKey(),
  workId: id("work_id").notNull(),
  name: varchar("name", { length: 190 }).notNull(),
  kind: varchar("kind", { length: 60 }),
  arranger: varchar("arranger", { length: 190 }),
  keySignature: varchar("key_signature", { length: 20 }),
  timeSignature: varchar("time_signature", { length: 20 }),
  tempo: int("tempo"),
  level: varchar("level", { length: 60 }),
  metadata: json("metadata"),
  ownerId: id("owner_id"),
  createdAt: ts("created_at").notNull(),
  deletedAt: ts("deleted_at"),
}, (t) => [index("arr_work_idx").on(t.workId)]);

/** Cây danh mục nhiều cấp, sửa được trong Admin (không viết cứng trong mã). */
export const categories = mysqlTable("categories", {
  id: id().primaryKey(),
  parentId: id("parent_id"),
  name: varchar("name", { length: 190 }).notNull(),
  sortOrder: int("sort_order").notNull().default(0),
  hidden: boolean("hidden").notNull().default(false),
  legacyNodeId: varchar("legacy_node_id", { length: 64 }),
  createdAt: ts("created_at").notNull(),
}, (t) => [index("cat_parent_idx").on(t.parentId)]);

/** entity_type: work | arrangement | asset | lesson */
export const entityCategories = mysqlTable("entity_categories", {
  entityType: varchar("entity_type", { length: 20 }).notNull(),
  entityId: id("entity_id").notNull(),
  categoryId: id("category_id").notNull(),
}, (t) => [primaryKey({ columns: [t.entityType, t.entityId, t.categoryId] }), index("ec_cat_idx").on(t.categoryId)]);

export const attributeDefinitions = mysqlTable("attribute_definitions", {
  id: id().primaryKey(),
  key: varchar("key", { length: 60 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  multi: boolean("multi").notNull().default(true),
  sortOrder: int("sort_order").notNull().default(0),
}, (t) => [uniqueIndex("ad_key_uq").on(t.key)]);

export const attributeValues = mysqlTable("attribute_values", {
  id: id().primaryKey(),
  definitionId: id("definition_id").notNull(),
  value: varchar("value", { length: 190 }).notNull(),
  synonyms: json("synonyms"),
  sortOrder: int("sort_order").notNull().default(0),
}, (t) => [index("av_def_idx").on(t.definitionId)]);

export const entityAttributes = mysqlTable("entity_attributes", {
  entityType: varchar("entity_type", { length: 20 }).notNull(),
  entityId: id("entity_id").notNull(),
  valueId: id("value_id").notNull(),
}, (t) => [primaryKey({ columns: [t.entityType, t.entityId, t.valueId] }), index("ea_val_idx").on(t.valueId)]);

export const tags = mysqlTable("tags", {
  id: id().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  normalized: varchar("normalized", { length: 120 }).notNull(),
}, (t) => [uniqueIndex("tags_norm_uq").on(t.normalized)]);

export const entityTags = mysqlTable("entity_tags", {
  entityType: varchar("entity_type", { length: 20 }).notNull(),
  entityId: id("entity_id").notNull(),
  tagId: id("tag_id").notNull(),
}, (t) => [primaryKey({ columns: [t.entityType, t.entityId, t.tagId] }), index("et_tag_idx").on(t.tagId)]);

export const collections = mysqlTable("collections", {
  id: id().primaryKey(),
  code: varchar("code", { length: 40 }),
  title: varchar("title", { length: 255 }).notNull(),
  coverAssetId: id("cover_asset_id"),
  metadata: json("metadata"),
  ownerId: id("owner_id"),
  libraryId: id("library_id"),
  createdAt: ts("created_at").notNull(),
  deletedAt: ts("deleted_at"),
});

/** Tập > phần > chương > mục, sắp xếp kéo thả. */
export const collectionNodes = mysqlTable("collection_nodes", {
  id: id().primaryKey(),
  collectionId: id("collection_id").notNull(),
  parentId: id("parent_id"),
  kind: varchar("kind", { length: 20 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  sortOrder: int("sort_order").notNull().default(0),
}, (t) => [index("cn_col_idx").on(t.collectionId, t.parentId)]);

export const collectionItems = mysqlTable("collection_items", {
  id: id().primaryKey(),
  collectionId: id("collection_id").notNull(),
  nodeId: id("node_id"),
  workId: id("work_id"),
  arrangementId: id("arrangement_id"),
  assetId: id("asset_id"),
  sortOrder: int("sort_order").notNull().default(0),
  page: varchar("page", { length: 20 }),
}, (t) => [index("ci_col_idx").on(t.collectionId, t.nodeId)]);

export const folderItems = mysqlTable("folder_items", {
  folderId: id("folder_id").notNull(),
  assetId: id("asset_id").notNull(),
  sortOrder: int("sort_order").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.folderId, t.assetId] }), index("fi_asset_idx").on(t.assetId)]);

/** Bài học trỏ tới tài nguyên theo ID (thay đường dẫn chữ). role: score | beat | vocal | sample | pdf | video | image | extra */
export const lessonAssets = mysqlTable("lesson_assets", {
  lessonId: id("lesson_id").notNull(),
  role: varchar("role", { length: 20 }).notNull(),
  assetId: id("asset_id").notNull(),
  versionId: id("version_id"),
  sortOrder: int("sort_order").notNull().default(0),
  /** Trường cũ của bài (xml, backing, sample…) để đối chiếu. */
  legacyField: varchar("legacy_field", { length: 60 }),
}, (t) => [primaryKey({ columns: [t.lessonId, t.role, t.assetId] }), index("la_asset_idx").on(t.assetId)]);

export const moduleAssetConfigs = mysqlTable("module_asset_configs", {
  id: id().primaryKey(),
  lessonId: id("lesson_id").notNull(),
  module: varchar("module", { length: 40 }).notNull(),
  assetId: id("asset_id").notNull(),
  config: json("config").notNull(),
  updatedAt: ts("updated_at"),
}, (t) => [uniqueIndex("mac_uq").on(t.lessonId, t.module, t.assetId)]);

/**
 * Chia sẻ. resource_type: asset | folder | library | collection.
 * grantee_type: user | group | module | all_teachers | public. flags: bitmask (xem lib/library/permissions.ts).
 * deny = ngoại lệ chặn ở cấp gần hơn.
 */
export const resourceShares = mysqlTable("resource_shares", {
  id: id().primaryKey(),
  resourceType: varchar("resource_type", { length: 20 }).notNull(),
  resourceId: id("resource_id").notNull(),
  granteeType: varchar("grantee_type", { length: 20 }).notNull(),
  granteeId: id("grantee_id"),
  flags: int("flags").notNull(),
  deny: boolean("deny").notNull().default(false),
  grantedBy: id("granted_by").notNull(),
  createdAt: ts("created_at").notNull(),
  revokedAt: ts("revoked_at"),
}, (t) => [index("rs_res_idx").on(t.resourceType, t.resourceId), index("rs_grantee_idx").on(t.granteeType, t.granteeId)]);

export const teacherGroups = mysqlTable("teacher_groups", {
  id: id().primaryKey(),
  name: varchar("name", { length: 190 }).notNull(),
  createdAt: ts("created_at").notNull(),
});

export const teacherGroupMembers = mysqlTable("teacher_group_members", {
  groupId: id("group_id").notNull(),
  userId: id("user_id").notNull(),
}, (t) => [primaryKey({ columns: [t.groupId, t.userId] }), index("tgm_user_idx").on(t.userId)]);

export const userModulePermissions = mysqlTable("user_module_permissions", {
  userId: id("user_id").notNull(),
  module: varchar("module", { length: 40 }).notNull(),
  enabled: boolean("enabled").notNull().default(true),
}, (t) => [primaryKey({ columns: [t.userId, t.module] })]);

export const auditLogs = mysqlTable("audit_logs", {
  id: int("id").autoincrement().primaryKey(),
  actorId: id("actor_id"),
  action: varchar("action", { length: 40 }).notNull(),
  entityType: varchar("entity_type", { length: 20 }).notNull(),
  entityId: id("entity_id").notNull(),
  before: json("before"),
  after: json("after"),
  createdAt: ts("created_at").notNull(),
}, (t) => [index("al_entity_idx").on(t.entityType, t.entityId), index("al_actor_idx").on(t.actorId)]);

export const uploadSessions = mysqlTable("upload_sessions", {
  id: id().primaryKey(),
  userId: id("user_id").notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  size: bigint("size", { mode: "number" }).notNull(),
  received: bigint("received", { mode: "number" }).notNull().default(0),
  status: varchar("status", { length: 20 }).notNull(),
  targetFolderId: id("target_folder_id"),
  createdAt: ts("created_at").notNull(),
});

export const recentAssets = mysqlTable("recent_assets", {
  userId: id("user_id").notNull(),
  assetId: id("asset_id").notNull(),
  usedAt: ts("used_at").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.assetId] })]);

export const assetFavorites = mysqlTable("asset_favorites", {
  userId: id("user_id").notNull(),
  assetId: id("asset_id").notNull(),
  createdAt: ts("created_at").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.assetId] })]);

export const savedFilters = mysqlTable("saved_filters", {
  id: id().primaryKey(),
  userId: id("user_id").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  query: json("query").notNull(),
});

/** Ghi lại các bước dựng thư viện đã chạy (DDL, đồng bộ dữ liệu cũ). */
export const libraryMigrations = mysqlTable("library_migrations", {
  key: varchar("key", { length: 80 }).primaryKey(),
  appliedAt: ts("applied_at").notNull(),
  summary: json("summary"),
});
