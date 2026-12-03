import type { Env } from "../types";
import { nowIso } from "../lib/clock";
import { ulid } from "../lib/ids";
import { ageInDays } from "@shared/domain/age";
import { findCategoryByKey } from "../repositories/categoryRepo";
import { ensureWorld, evaluateWorldUnlocks, syncWorldObjects } from "./world";

export const BACKUP_FORMAT_VERSION = 1;

export interface BackupMedia {
  id: string;
  mediaType: string;
  role: string;
  mimeType: string;
  file: string;
  sourceFile: string | null;
}

export interface BackupMemory {
  id: string;
  title: string;
  categoryKey: string;
  eventDate: string;
  description: string | null;
  childComment: string | null;
  parentComment: string | null;
  childId: string | null;
  videoMode: string;
  createdAt: string;
  media: BackupMedia[];
}

export interface BackupManifest {
  formatVersion: number;
  exportedAt: string;
  world: { name: string };
  children: Array<{ id: string; displayName: string; birthDate: string; sortOrder: number }>;
  memories: BackupMemory[];
}

function extensionFor(mimeType: string): string {
  if (mimeType.includes("png")) return "png";
  if (mimeType.includes("jpeg")) return "jpg";
  if (mimeType.includes("webp")) return "webp";
  if (mimeType.includes("webm")) return "webm";
  if (mimeType.includes("mp4")) return "mp4";
  if (mimeType.includes("mpeg")) return "mp3";
  return "bin";
}

export async function buildManifest(env: Env, museumId: string): Promise<BackupManifest> {
  const [world, children, memories, media] = await Promise.all([
    env.DB.prepare("SELECT name FROM worlds WHERE museum_id = ?")
      .bind(museumId)
      .first<{ name: string }>(),
    env.DB.prepare(
      "SELECT id, display_name, birth_date, sort_order FROM children WHERE museum_id = ? AND deleted_at IS NULL ORDER BY sort_order",
    )
      .bind(museumId)
      .all<{ id: string; display_name: string; birth_date: string; sort_order: number }>(),
    env.DB.prepare(
      `SELECT e.id, e.title, c.category_key, e.event_date, e.description, e.child_comment,
              e.parent_comment, e.child_id, e.video_mode, e.created_at
         FROM exhibits e JOIN categories c ON c.id = e.category_id
        WHERE e.museum_id = ? AND e.deleted_at IS NULL
        ORDER BY e.event_date ASC`,
    )
      .bind(museumId)
      .all<{
        id: string;
        title: string;
        category_key: string;
        event_date: string;
        description: string | null;
        child_comment: string | null;
        parent_comment: string | null;
        child_id: string | null;
        video_mode: string;
        created_at: string;
      }>(),
    env.DB.prepare(
      `SELECT id, exhibit_id, media_type, role, mime_type, source_object_key
         FROM media_assets
        WHERE museum_id = ? AND deleted_at IS NULL AND status = 'ready' AND exhibit_id IS NOT NULL
        ORDER BY sort_order ASC`,
    )
      .bind(museumId)
      .all<{
        id: string;
        exhibit_id: string;
        media_type: string;
        role: string;
        mime_type: string;
        source_object_key: string | null;
      }>(),
  ]);

  const mediaByExhibit = new Map<string, BackupMedia[]>();
  for (const row of media.results) {
    const extension = extensionFor(row.mime_type);
    const entry: BackupMedia = {
      id: row.id,
      mediaType: row.media_type,
      role: row.role,
      mimeType: row.mime_type,
      file: `media/${row.id}.${extension}`,
      sourceFile: row.source_object_key ? `media/${row.id}.source.${extension}` : null,
    };
    const list = mediaByExhibit.get(row.exhibit_id) ?? [];
    list.push(entry);
    mediaByExhibit.set(row.exhibit_id, list);
  }

  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: nowIso(),
    world: { name: world?.name ?? "わが家の世界" },
    children: children.results.map((row) => ({
      id: row.id,
      displayName: row.display_name,
      birthDate: row.birth_date,
      sortOrder: row.sort_order,
    })),
    memories: memories.results.map((row) => ({
      id: row.id,
      title: row.title,
      categoryKey: row.category_key,
      eventDate: row.event_date,
      description: row.description,
      childComment: row.child_comment,
      parentComment: row.parent_comment,
      childId: row.child_id,
      videoMode: row.video_mode,
      createdAt: row.created_at,
      media: mediaByExhibit.get(row.id) ?? [],
    })),
  };
}

export interface ImportResult {
  children: number;
  memories: number;
  media: Array<{ oldId: string; newId: string; mimeType: string; hasSource: boolean }>;
}

/**
 * バックアップを現在の博物館へ「追加」する（既存データは消さない）。
 * メディアは pending 行だけ作り、実体はクライアントがアップロードする。
 */
export async function importManifest(
  env: Env,
  museumId: string,
  manifest: BackupManifest,
): Promise<ImportResult> {
  if (manifest.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new Error("バックアップの形式が対応していません");
  }

  const now = nowIso();
  const existingChildren = await env.DB.prepare(
    "SELECT id, display_name, birth_date FROM children WHERE museum_id = ? AND deleted_at IS NULL",
  )
    .bind(museumId)
    .all<{ id: string; display_name: string; birth_date: string }>();

  const childMap = new Map<string, string>();
  const childByKey = new Map(
    existingChildren.results.map((row) => [`${row.display_name}|${row.birth_date}`, row.id]),
  );
  const childBirth = new Map<string, string>();
  for (const row of existingChildren.results) childBirth.set(row.id, row.birth_date);

  let createdChildren = 0;
  for (const child of manifest.children) {
    const key = `${child.displayName}|${child.birthDate}`;
    const existing = childByKey.get(key);
    if (existing) {
      childMap.set(child.id, existing);
      continue;
    }
    const id = ulid();
    await env.DB.prepare(
      `INSERT INTO children (id, museum_id, display_name, birth_date, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, museumId, child.displayName, child.birthDate, child.sortOrder, now, now)
      .run();
    childMap.set(child.id, id);
    childBirth.set(id, child.birthDate);
    createdChildren += 1;
  }

  const mediaMap: ImportResult["media"] = [];
  let createdMemories = 0;

  for (const memory of manifest.memories) {
    const category = await findCategoryByKey(env, memory.categoryKey);
    if (!category) continue;

    const id = ulid();
    const childId = memory.childId ? childMap.get(memory.childId) ?? null : null;
    const birth = childId ? childBirth.get(childId) : undefined;
    const ageDays = birth ? ageInDays(birth, memory.eventDate) : null;

    await env.DB.prepare(
      `INSERT INTO exhibits
         (id, museum_id, child_id, title, category_id, description, child_comment, parent_comment,
          event_date, age_days, video_mode, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        museumId,
        childId,
        memory.title,
        category.id,
        memory.description,
        memory.childComment,
        memory.parentComment,
        memory.eventDate,
        ageDays,
        memory.videoMode === "local" ? "none" : memory.videoMode,
        now,
        now,
      )
      .run();
    createdMemories += 1;

    for (const medium of memory.media) {
      const assetId = ulid();
      await env.DB.prepare(
        `INSERT INTO media_assets
           (id, museum_id, exhibit_id, object_key, media_type, role, mime_type, file_size,
            status, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'pending', 0, ?, ?)`,
      )
        .bind(
          assetId,
          museumId,
          id,
          `m/${museumId}/${assetId}/original`,
          medium.mediaType,
          medium.role,
          medium.mimeType,
          now,
          now,
        )
        .run();

      mediaMap.push({
        oldId: medium.id,
        newId: assetId,
        mimeType: medium.mimeType,
        hasSource: Boolean(medium.sourceFile),
      });
    }
  }

  const world = await ensureWorld(env, museumId);
  await evaluateWorldUnlocks(env, world.id, museumId);
  await syncWorldObjects(env, world.id, museumId);

  return { children: createdChildren, memories: createdMemories, media: mediaMap };
}