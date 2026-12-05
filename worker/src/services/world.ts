import type { Env } from "../types";
import { nowIso } from "../lib/clock";
import { ulid } from "../lib/ids";
import {
  buildWorldMetrics,
  evaluateUnlockRule,
  fallbackPosition,
  objectRulesFor,
  unlockProgress,
  WORLD_ANCHORS,
  WORLD_AREAS,
  type UnlockRule,
  type WorldMetrics,
} from "@shared/domain/world";
import type { WorldSummary, WorldObject } from "@shared/types/world";
import { countByCategory } from "../repositories/exhibitRepo";
import { listExhibits } from "../repositories/exhibitRepo";
import { toExhibitSummary } from "./mappers";

export interface WorldRow {
  id: string;
  museum_id: string;
  name: string;
  created_at: string;
}

interface AreaRow {
  id: string;
  area_key: string;
  name: string;
  unlocked_at: string | null;
}

/** 世界が無ければ作り、エリアを揃える（冪等）。 */
export async function ensureWorld(env: Env, museumId: string): Promise<WorldRow> {
  const now = nowIso();

  let world = await env.DB.prepare(
    "SELECT id, museum_id, name, created_at FROM worlds WHERE museum_id = ?",
  )
    .bind(museumId)
    .first<WorldRow>();

  if (!world) {
    const id = ulid();
    await env.DB.prepare(
      `INSERT INTO worlds (id, museum_id, name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
      .bind(id, museumId, "わが家の世界", now, now)
      .run();

    world = { id, museum_id: museumId, name: "わが家の世界", created_at: now };
  }

  const existing = await env.DB.prepare("SELECT area_key FROM world_areas WHERE world_id = ?")
    .bind(world.id)
    .all<{ area_key: string }>();
  const known = new Set(existing.results.map((row) => row.area_key));

  for (const area of WORLD_AREAS) {
    if (known.has(area.key)) continue;

    const initial = area.key === "home" || area.key === "garden";
    await env.DB.prepare(
      `INSERT INTO world_areas (id, world_id, area_key, name, unlocked_at, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(world_id, area_key) DO NOTHING`,
    )
      .bind(ulid(), world.id, area.key, area.name, initial ? now : null, area.order)
      .run();

    if (initial) {
      await env.DB.prepare(
        `INSERT INTO unlock_states (museum_id, unlock_id, rule_version, unlocked_at)
         VALUES (?, ?, 1, ?) ON CONFLICT(museum_id, unlock_id) DO NOTHING`,
      )
        .bind(museumId, area.key, now)
        .run();
    }
  }

  return world;
}

export async function worldMetrics(env: Env, museumId: string): Promise<WorldMetrics> {
  const rows = await countByCategory(env, museumId);
  return buildWorldMetrics(rows.map((row) => ({ categoryKey: row.category_key, count: row.count })));
}

interface MemoryRow {
  id: string;
  category_key: string;
}

export interface CreatedWorldObject {
  id: string;
  memoryId: string;
  objectType: string;
  areaKey: string;
}

/**
 * 記録と世界の物体を同期する（冪等）。
 * - 開放済みエリアのぶんだけ物体を作る
 * - 既に (記録 × エリア × 種類) があるものは作らない
 * - onlyMemoryId を渡すと、その記録のぶんだけを対象にする（新規登録時）
 */
export async function syncWorldObjects(
  env: Env,
  worldId: string,
  museumId: string,
  onlyMemoryId?: string,
): Promise<CreatedWorldObject[]> {
  const [areaRows, linkRows, memoryRows] = await Promise.all([
    env.DB.prepare("SELECT id, area_key, unlocked_at FROM world_areas WHERE world_id = ?")
      .bind(worldId)
      .all<{ id: string; area_key: string; unlocked_at: string | null }>(),
    env.DB.prepare(
      `SELECT l.memory_id, a.area_key, o.object_type
         FROM memory_object_links l
         JOIN world_objects o ON o.id = l.object_id
         JOIN world_areas a ON a.id = o.area_id
        WHERE o.world_id = ? AND o.deleted_at IS NULL`,
    )
      .bind(worldId)
      .all<{ memory_id: string; area_key: string; object_type: string }>(),
    onlyMemoryId
      ? env.DB.prepare(
          `SELECT e.id, c.category_key
             FROM exhibits e JOIN categories c ON c.id = e.category_id
            WHERE e.museum_id = ? AND e.id = ? AND e.deleted_at IS NULL`,
        )
          .bind(museumId, onlyMemoryId)
          .all<MemoryRow>()
      : env.DB.prepare(
          `SELECT e.id, c.category_key
             FROM exhibits e JOIN categories c ON c.id = e.category_id
            WHERE e.museum_id = ? AND e.deleted_at IS NULL
            ORDER BY e.event_date ASC`,
        )
          .bind(museumId)
          .all<MemoryRow>(),
  ]);

  const unlocked = new Set(
    areaRows.results.filter((row) => row.unlocked_at !== null).map((row) => row.area_key),
  );
  const areaIdByKey = new Map(areaRows.results.map((row) => [row.area_key, row.id]));
  const have = new Set(
    linkRows.results.map((row) => `${row.memory_id}|${row.area_key}|${row.object_type}`),
  );

  const anchorRows = await env.DB.prepare(
    "SELECT anchor_key FROM world_objects WHERE world_id = ? AND anchor_key IS NOT NULL AND deleted_at IS NULL",
  )
    .bind(worldId)
    .all<{ anchor_key: string }>();
  const usedAnchors = new Set(anchorRows.results.map((row) => row.anchor_key));

  const overflow: Record<string, number> = {};
  const created: CreatedWorldObject[] = [];
  const now = nowIso();

  for (const memory of memoryRows.results) {
    for (const rule of objectRulesFor(memory.category_key)) {
      if (!unlocked.has(rule.areaKey)) continue;

      const key = `${memory.id}|${rule.areaKey}|${rule.objectType}`;
      if (have.has(key)) continue;

      const areaId = areaIdByKey.get(rule.areaKey);
      if (!areaId) continue;

      const anchor = WORLD_ANCHORS.find(
        (candidate) =>
          candidate.areaKey === rule.areaKey &&
          candidate.objectType === rule.objectType &&
          !usedAnchors.has(candidate.key),
      );

      let x: number;
      let y: number;
      let z: number;
      let rotY: number;
      let anchorKey: string | null;

      if (anchor) {
        usedAnchors.add(anchor.key);
        ({ x, y, z, rotY } = anchor);
        anchorKey = anchor.key;
      } else {
        const index = overflow[rule.objectType] ?? 0;
        overflow[rule.objectType] = index + 1;
        ({ x, y, z, rotY } = fallbackPosition(rule.objectType, index));
        anchorKey = null;
      }

      const objectId = ulid();
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO world_objects
             (id, world_id, area_id, object_type, anchor_key, pos_x, pos_y, pos_z, rot_y, scale, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        ).bind(objectId, worldId, areaId, rule.objectType, anchorKey, x, y, z, rotY, now, now),
        env.DB.prepare(
          "INSERT INTO memory_object_links (memory_id, object_id, role, created_at) VALUES (?, ?, 'primary', ?)",
        ).bind(memory.id, objectId, now),
      ]);

      have.add(key);
      created.push({ id: objectId, memoryId: memory.id, objectType: rule.objectType, areaKey: rule.areaKey });
    }
  }

  return created;
}

export interface UnlockedArea {
  areaKey: string;
  name: string;
}

/** 条件をDBから読み、満たしたエリアを開放する。開放済みは巻き戻さない。 */
export async function evaluateWorldUnlocks(
  env: Env,
  worldId: string,
  museumId: string,
): Promise<UnlockedArea[]> {
  const [metrics, conditions] = await Promise.all([
    worldMetrics(env, museumId),
    env.DB.prepare(
      "SELECT area_key, rule_json FROM unlock_conditions WHERE is_active = 1",
    ).all<{ area_key: string; rule_json: string }>(),
  ]);

  const names = new Map(WORLD_AREAS.map((area) => [area.key, area.name]));
  const unlocked: UnlockedArea[] = [];
  const now = nowIso();

  for (const condition of conditions.results) {
    let rule: UnlockRule;
    try {
      rule = JSON.parse(condition.rule_json) as UnlockRule;
    } catch {
      continue;
    }

    if (!evaluateUnlockRule(rule, metrics)) continue;

    const inserted = await env.DB.prepare(
      `INSERT INTO unlock_states (museum_id, unlock_id, rule_version, unlocked_at)
       VALUES (?, ?, 1, ?) ON CONFLICT(museum_id, unlock_id) DO NOTHING`,
    )
      .bind(museumId, condition.area_key, now)
      .run();

    if ((inserted.meta.changes ?? 0) > 0) {
      await env.DB.prepare(
        "UPDATE world_areas SET unlocked_at = ? WHERE world_id = ? AND area_key = ? AND unlocked_at IS NULL",
      )
        .bind(now, worldId, condition.area_key)
        .run();

      unlocked.push({
        areaKey: condition.area_key,
        name: names.get(condition.area_key) ?? condition.area_key,
      });
    }
  }

  for (const [metric, value] of Object.entries(metrics)) {
    await env.DB.prepare(
      `INSERT INTO world_progress (world_id, metric, value, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(world_id, metric) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
      .bind(worldId, metric, value, now)
      .run();
  }

  return unlocked;
}

interface ObjectRow {
  id: string;
  object_type: string;
  area_key: string;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  rot_y: number;
  scale: number;
  memory_id: string | null;
  title: string | null;
  category_key: string | null;
  category_name: string | null;
  event_date: string | null;
  thumb_id: string | null;
}

/** 世界の要約。初回アクセス時にバックフィルと開放判定も行う。 */
export async function getWorldSummary(env: Env, museumId: string): Promise<WorldSummary> {
  const world = await ensureWorld(env, museumId);

  // 先に開放判定をしてから、開放済みエリアの物体を揃える（冪等）
  await evaluateWorldUnlocks(env, world.id, museumId);
  await syncWorldObjects(env, world.id, museumId);

  const [areaRows, objectRows, metrics, recent] = await Promise.all([
    env.DB.prepare(
      "SELECT area_key, name, unlocked_at FROM world_areas WHERE world_id = ? ORDER BY sort_order ASC",
    )
      .bind(world.id)
      .all<AreaRow>(),
    env.DB.prepare(
      `SELECT o.id, o.object_type, a.area_key, o.pos_x, o.pos_y, o.pos_z, o.rot_y, o.scale,
              e.id AS memory_id, e.title, c.category_key, c.name AS category_name, e.event_date,
              (SELECT m.id FROM media_assets m
                WHERE m.exhibit_id = e.id AND m.deleted_at IS NULL AND m.status = 'ready'
                  AND m.media_type = 'image'
                ORDER BY CASE m.role WHEN 'hero' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, m.sort_order
                LIMIT 1) AS thumb_id
         FROM world_objects o
         JOIN world_areas a ON a.id = o.area_id
         LEFT JOIN memory_object_links l ON l.object_id = o.id
         LEFT JOIN exhibits e ON e.id = l.memory_id AND e.deleted_at IS NULL
         LEFT JOIN categories c ON c.id = e.category_id
        WHERE o.world_id = ? AND o.deleted_at IS NULL
        ORDER BY o.created_at ASC`,
    )
      .bind(world.id)
      .all<ObjectRow>(),
    worldMetrics(env, museumId),
    listExhibits(env, museumId, { limit: 6 }),
  ]);

  const objects: WorldObject[] = objectRows.results.map((row) => ({
    id: row.id,
    objectType: row.object_type,
    areaKey: row.area_key,
    x: row.pos_x,
    y: row.pos_y,
    z: row.pos_z,
    rotY: row.rot_y,
    scale: row.scale,
    memory:
      row.memory_id && row.title
        ? {
            id: row.memory_id,
            title: row.title,
            categoryKey: row.category_key ?? "",
            categoryName: row.category_name ?? "",
            eventDate: row.event_date ?? "",
            thumbUrl: row.thumb_id ? `/api/media/${row.thumb_id}/content` : null,
          }
        : null,
  }));

  const unlockedKeys = new Set(
    areaRows.results.filter((row) => row.unlocked_at).map((row) => row.area_key),
  );

  const conditions = await env.DB.prepare(
    "SELECT area_key, rule_json FROM unlock_conditions WHERE is_active = 1",
  ).all<{ area_key: string; rule_json: string }>();

  let nextUnlock: WorldSummary["nextUnlock"] = null;
  for (const condition of conditions.results) {
    if (unlockedKeys.has(condition.area_key)) continue;
    let rule: UnlockRule;
    try {
      rule = JSON.parse(condition.rule_json) as UnlockRule;
    } catch {
      continue;
    }
    const progress = unlockProgress(rule, metrics);
    if (progress.target === null) continue;
    const area = WORLD_AREAS.find((entry) => entry.key === condition.area_key);
    nextUnlock = {
      areaKey: condition.area_key,
      name: area?.name ?? condition.area_key,
      current: progress.current,
      target: progress.target,
    };
    break;
  }

  return {
    id: world.id,
    name: world.name,
    createdAt: world.created_at,
    areas: areaRows.results.map((row) => ({
      key: row.area_key,
      name: row.name,
      description: WORLD_AREAS.find((area) => area.key === row.area_key)?.description ?? "",
      unlocked: row.unlocked_at !== null,
      unlockedAt: row.unlocked_at,
    })),
    objects,
    metrics: {
      total: metrics.total,
      art_count: metrics.art_count,
      nature_count: metrics.nature_count,
      memory_count: metrics.memory_count,
      words_count: metrics.words_count,
    },
    nextUnlock,
    recentMemories: recent.map(toExhibitSummary).map((item) => ({
      id: item.id,
      title: item.title,
      categoryKey: item.categoryKey,
      categoryName: item.categoryName,
      eventDate: item.eventDate,
      thumbUrl: item.thumbUrl,
    })),
  };
}