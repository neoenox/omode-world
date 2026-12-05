import type { Env } from "../types";
import { HttpError } from "../lib/http";
import { isoPlusDays, nowIso } from "../lib/clock";
import { ageInDays } from "@shared/domain/age";
import type { ExhibitCreateInput, ExhibitUpdateInput } from "@shared/schemas";
import { findCategoryByKey } from "../repositories/categoryRepo";
import { listChildren } from "../repositories/childRepo";
import { findExhibit } from "../repositories/exhibitRepo";
import { placeExhibit } from "./placement";
import { evaluateUnlocks } from "./unlock";
import { ensureWorld, evaluateWorldUnlocks, syncWorldObjects } from "./world";

async function resolveChildId(env: Env, museumId: string, requested: string | null | undefined): Promise<string | null> {
  const children = await listChildren(env, museumId);
  if (requested) {
    const found = children.find((child) => child.id === requested);
    if (!found) throw new HttpError(404, "NOT_FOUND", "子供が見つかりません");
    return found.id;
  }
  return children[0]?.id ?? null;
}

async function assertMediaAttachable(env: Env, museumId: string, mediaIds: string[]): Promise<void> {
  if (mediaIds.length === 0) return;

  const placeholders = mediaIds.map(() => "?").join(",");
  const rows = await env.DB.prepare(
    `SELECT id FROM media_assets
      WHERE museum_id = ? AND deleted_at IS NULL AND exhibit_id IS NULL AND status = 'ready'
        AND id IN (${placeholders})`,
  )
    .bind(museumId, ...mediaIds)
    .all<{ id: string }>();

  if (rows.results.length !== new Set(mediaIds).size) {
    throw new HttpError(404, "NOT_FOUND", "メディアが見つかりません");
  }
}

export interface CreateExhibitResult {
  id: string;
  newlyUnlocked: string[];
  worldChanges: Array<{ objectId: string; objectType: string; areaKey: string }>;
}

export async function createExhibit(
  env: Env,
  museumId: string,
  input: ExhibitCreateInput,
): Promise<CreateExhibitResult> {
  const category = await findCategoryByKey(env, input.categoryKey);
  if (!category) throw new HttpError(422, "VALIDATION_ERROR", "カテゴリが不正です");

  const childId = await resolveChildId(env, museumId, input.childId);
  const mediaIds = input.mediaIds ?? [];
  const audioId = input.audioMediaId ?? null;
  const videoId = input.videoMediaId ?? null;
  await assertMediaAttachable(env, museumId, [
    ...mediaIds,
    ...(audioId ? [audioId] : []),
    ...(videoId ? [videoId] : []),
  ]);

  let ageDays: number | null = null;
  if (childId) {
    const children = await listChildren(env, museumId);
    const child = children.find((entry) => entry.id === childId);
    if (child) ageDays = ageInDays(child.birth_date, input.eventDate);
  }

  const now = nowIso();
  const videoMode = videoId ? "cloud" : input.videoMode === "local" ? "local" : "none";
  const statements = [
    env.DB.prepare(
      `INSERT INTO exhibits
         (id, museum_id, child_id, title, category_id, description, child_comment, parent_comment,
          event_date, age_days, video_mode, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      input.id,
      museumId,
      childId,
      input.title,
      category.id,
      input.description ?? null,
      input.childComment ?? null,
      input.parentComment ?? null,
      input.eventDate,
      ageDays,
      videoMode,
      now,
      now,
    ),
    ...mediaIds.map((mediaId, index) =>
      env.DB.prepare(
        `UPDATE media_assets
            SET exhibit_id = ?, role = ?, sort_order = ?, updated_at = ?
          WHERE id = ? AND museum_id = ?`,
      ).bind(input.id, index === 0 ? "hero" : "gallery", index, now, mediaId, museumId),
    ),
    ...(audioId
      ? [
          env.DB.prepare(
            `UPDATE media_assets
                SET exhibit_id = ?, role = 'audio_comment', sort_order = 0, updated_at = ?
              WHERE id = ? AND museum_id = ?`,
          ).bind(input.id, now, audioId, museumId),
        ]
      : []),
    ...(videoId
      ? [
          env.DB.prepare(
            `UPDATE media_assets
                SET exhibit_id = ?, role = 'video', sort_order = 0, updated_at = ?
              WHERE id = ? AND museum_id = ? AND media_type = 'video'`,
          ).bind(input.id, now, videoId, museumId),
        ]
      : []),
  ];

  await env.DB.batch(statements);

  await placeExhibit(env, {
    museumId,
    exhibitId: input.id,
    categoryKey: input.categoryKey,
  });

  const newly = await evaluateUnlocks(env, museumId);

  // 仮想世界にも反映する（記録 → 世界の物体）
  const world = await ensureWorld(env, museumId);
  const unlockedAreas = await evaluateWorldUnlocks(env, world.id, museumId);
  const created = await syncWorldObjects(env, world.id, museumId, input.id);
  const worldChanges = created
    .filter((object) => object.memoryId === input.id)
    .map((object) => ({ objectId: object.id, objectType: object.objectType, areaKey: object.areaKey }));

  return {
    id: input.id,
    newlyUnlocked: [
      ...newly.map((rule) => rule.label),
      ...unlockedAreas.map((area) => area.name),
    ],
    worldChanges,
  };
}

export async function updateExhibit(
  env: Env,
  museumId: string,
  id: string,
  expectedVersion: number,
  input: ExhibitUpdateInput,
): Promise<{ version: number }> {
  const assignments: string[] = [];
  const values: unknown[] = [];

  if (input.title !== undefined) {
    assignments.push("title = ?");
    values.push(input.title);
  }
  if (input.categoryKey !== undefined) {
    const category = await findCategoryByKey(env, input.categoryKey);
    if (!category) throw new HttpError(422, "VALIDATION_ERROR", "カテゴリが不正です");
    assignments.push("category_id = ?");
    values.push(category.id);
  }
  if (input.eventDate !== undefined) {
    assignments.push("event_date = ?");
    values.push(input.eventDate);
  }
  if (input.description !== undefined) {
    assignments.push("description = ?");
    values.push(input.description);
  }
  if (input.childComment !== undefined) {
    assignments.push("child_comment = ?");
    values.push(input.childComment);
  }
  if (input.parentComment !== undefined) {
    assignments.push("parent_comment = ?");
    values.push(input.parentComment);
  }
  if (input.childId !== undefined) {
    const childId = await resolveChildId(env, museumId, input.childId);
    assignments.push("child_id = ?");
    values.push(childId);
  }

  if (assignments.length === 0) {
    return { version: expectedVersion };
  }

  assignments.push("version = version + 1", "updated_at = ?");
  values.push(nowIso(), museumId, id, expectedVersion);

  const updated = await env.DB.prepare(
    `UPDATE exhibits SET ${assignments.join(", ")}
      WHERE museum_id = ? AND id = ? AND version = ? AND deleted_at IS NULL
      RETURNING version`,
  )
    .bind(...values)
    .first<{ version: number }>();

  if (!updated) {
    const current = await env.DB.prepare(
      "SELECT version FROM exhibits WHERE museum_id = ? AND id = ? AND deleted_at IS NULL",
    )
      .bind(museumId, id)
      .first<{ version: number }>();

    if (!current) throw new HttpError(404, "NOT_FOUND", "展示物が見つかりません");
    throw new HttpError(409, "VERSION_CONFLICT", "他の端末で更新されています", {
      currentVersion: current.version,
    });
  }

  return updated;
}

export async function deleteExhibit(
  env: Env,
  museumId: string,
  id: string,
  expectedVersion: number,
): Promise<void> {
  const now = nowIso();
  const updated = await env.DB.prepare(
    `UPDATE exhibits SET deleted_at = ?, version = version + 1, updated_at = ?
      WHERE museum_id = ? AND id = ? AND version = ? AND deleted_at IS NULL
      RETURNING version`,
  )
    .bind(now, now, museumId, id, expectedVersion)
    .first<{ version: number }>();

  if (!updated) {
    const current = await env.DB.prepare(
      "SELECT version FROM exhibits WHERE museum_id = ? AND id = ? AND deleted_at IS NULL",
    )
      .bind(museumId, id)
      .first<{ version: number }>();
    if (!current) throw new HttpError(404, "NOT_FOUND", "展示物が見つかりません");
    throw new HttpError(409, "VERSION_CONFLICT", "他の端末で更新されています", {
      currentVersion: current.version,
    });
  }

  await env.DB.prepare(
    `UPDATE exhibit_placements SET deleted_at = ?, updated_at = ?
      WHERE exhibit_id = ? AND deleted_at IS NULL`,
  )
    .bind(now, now, id)
    .run();
}

export async function restoreExhibit(env: Env, museumId: string, id: string): Promise<void> {
  const now = nowIso();
  const row = await env.DB.prepare(
    "SELECT deleted_at FROM exhibits WHERE museum_id = ? AND id = ?",
  )
    .bind(museumId, id)
    .first<{ deleted_at: string | null }>();

  if (!row) throw new HttpError(404, "NOT_FOUND", "展示物が見つかりません");
  if (!row.deleted_at) return;

  const deadline = new Date(new Date(row.deleted_at).getTime() + 30 * 86_400_000);
  if (Date.now() > deadline.getTime()) {
    throw new HttpError(410, "GONE", "復元できる期間を過ぎています");
  }

  await env.DB.batch([
    env.DB.prepare(
      "UPDATE exhibits SET deleted_at = NULL, version = version + 1, updated_at = ? WHERE museum_id = ? AND id = ?",
    ).bind(now, museumId, id),
    env.DB.prepare(
      "UPDATE exhibit_placements SET deleted_at = NULL, updated_at = ? WHERE exhibit_id = ? AND deleted_at IS NOT NULL",
    ).bind(now, id),
  ]);

  await evaluateUnlocks(env, museumId);
}

export async function loadCreatedExhibit(env: Env, museumId: string, id: string) {
  const row = await findExhibit(env, museumId, id);
  if (!row) throw new HttpError(500, "INTERNAL", "展示物の取得に失敗しました");
  return row;
}

export function purgeDeadline(): string {
  return isoPlusDays(30);
}