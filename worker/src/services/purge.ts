import type { Env } from "../types";
import { isoPlusDays, nowIso } from "../lib/clock";

export interface PurgeResult {
  media: number;
  pendingUploads: number;
  exhibits: number;
  sessions: number;
  idempotencyKeys: number;
}

const BATCH = 200;

async function deleteObjects(env: Env, keys: Array<string | null>): Promise<void> {
  const present = keys.filter((key): key is string => Boolean(key));
  if (present.length === 0) return;
  await env.MEDIA.delete(present);
}

/**
 * 期限切れデータの物理削除。Cron から毎日呼ぶ。
 * - 論理削除から30日経過したメディア
 * - 24時間以上放置された未完了アップロード
 * - 論理削除から30日経過した展示物
 * - 期限切れセッション
 */
export async function purgeExpired(env: Env): Promise<PurgeResult> {
  const now = nowIso();
  const result: PurgeResult = {
    media: 0,
    pendingUploads: 0,
    exhibits: 0,
    sessions: 0,
    idempotencyKeys: 0,
  };

  const expiredMedia = await env.DB.prepare(
    `SELECT id, object_key, thumb_object_key, source_object_key
       FROM media_assets
      WHERE deleted_at IS NOT NULL AND purge_after IS NOT NULL AND purge_after <= ?
      LIMIT ?`,
  )
    .bind(now, BATCH)
    .all<{ id: string; object_key: string; thumb_object_key: string | null; source_object_key: string | null }>();

  for (const row of expiredMedia.results) {
    await deleteObjects(env, [row.object_key, row.thumb_object_key, row.source_object_key]);
    await env.DB.prepare("DELETE FROM media_assets WHERE id = ?").bind(row.id).run();
    result.media += 1;
  }

  const staleUploads = await env.DB.prepare(
    `SELECT id, object_key
       FROM media_assets
      WHERE status = 'pending' AND exhibit_id IS NULL AND created_at <= ?
      LIMIT ?`,
  )
    .bind(isoPlusDays(-1), BATCH)
    .all<{ id: string; object_key: string }>();

  for (const row of staleUploads.results) {
    await deleteObjects(env, [row.object_key]);
    await env.DB.prepare("DELETE FROM media_assets WHERE id = ?").bind(row.id).run();
    result.pendingUploads += 1;
  }

  const oldExhibits = await env.DB.prepare(
    `SELECT id FROM exhibits WHERE deleted_at IS NOT NULL AND deleted_at <= ? LIMIT ?`,
  )
    .bind(isoPlusDays(-30), BATCH)
    .all<{ id: string }>();

  for (const row of oldExhibits.results) {
    const media = await env.DB.prepare(
      "SELECT object_key, thumb_object_key, source_object_key FROM media_assets WHERE exhibit_id = ?",
    )
      .bind(row.id)
      .all<{ object_key: string; thumb_object_key: string | null; source_object_key: string | null }>();

    for (const asset of media.results) {
      await deleteObjects(env, [asset.object_key, asset.thumb_object_key, asset.source_object_key]);
    }

    await env.DB.batch([
      env.DB.prepare("DELETE FROM media_assets WHERE exhibit_id = ?").bind(row.id),
      env.DB.prepare("DELETE FROM exhibit_placements WHERE exhibit_id = ?").bind(row.id),
      env.DB.prepare("DELETE FROM exhibits WHERE id = ?").bind(row.id),
    ]);
    result.exhibits += 1;
  }

  const sessions = await env.DB.prepare(
    "DELETE FROM sessions WHERE absolute_expires_at <= ?",
  )
    .bind(now)
    .run();
  result.sessions = sessions.meta.changes ?? 0;

  const idempotency = await env.DB.prepare(
    "DELETE FROM idempotency_keys WHERE created_at <= ?",
  )
    .bind(isoPlusDays(-1))
    .run();
  result.idempotencyKeys = idempotency.meta.changes ?? 0;

  return result;
}