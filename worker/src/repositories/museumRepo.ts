import type { Env } from "../types";

export interface MuseumRow {
  id: string;
  owner_user_id: string;
  name: string;
  theme_id: string;
  visibility: string;
  timezone: string;
  default_view_mode: string;
  store_originals: number;
  created_at: string;
  updated_at: string;
}

export async function findMuseumByOwner(env: Env, userId: string): Promise<MuseumRow | null> {
  return env.DB.prepare(
    `SELECT id, owner_user_id, name, theme_id, visibility, timezone, default_view_mode,
            store_originals, created_at, updated_at
       FROM museums WHERE owner_user_id = ? AND deleted_at IS NULL`,
  )
    .bind(userId)
    .first<MuseumRow>();
}

export async function insertMuseum(
  env: Env,
  input: { id: string; ownerUserId: string; name: string; now: string },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO museums (id, owner_user_id, name, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  )
    .bind(input.id, input.ownerUserId, input.name, input.now, input.now)
    .run();
}

export async function updateMuseum(
  env: Env,
  museumId: string,
  input: {
    name?: string;
    themeId?: string;
    defaultViewMode?: string;
    storeOriginals?: boolean;
    now: string;
  },
): Promise<void> {
  const assignments: string[] = [];
  const values: unknown[] = [];

  if (input.name !== undefined) {
    assignments.push("name = ?");
    values.push(input.name);
  }
  if (input.themeId !== undefined) {
    assignments.push("theme_id = ?");
    values.push(input.themeId);
  }
  if (input.defaultViewMode !== undefined) {
    assignments.push("default_view_mode = ?");
    values.push(input.defaultViewMode);
  }
  if (input.storeOriginals !== undefined) {
    assignments.push("store_originals = ?");
    values.push(input.storeOriginals ? 1 : 0);
  }

  if (assignments.length === 0) return;

  assignments.push("updated_at = ?");
  values.push(input.now, museumId);

  await env.DB.prepare(`UPDATE museums SET ${assignments.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();
}

export async function countExhibits(env: Env, museumId: string): Promise<number> {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM exhibits WHERE museum_id = ? AND deleted_at IS NULL",
  )
    .bind(museumId)
    .first<{ count: number }>();
  return row?.count ?? 0;
}

export async function countRooms(env: Env, museumId: string): Promise<{ total: number; unlocked: number }> {
  const row = await env.DB.prepare(
    `SELECT
       COUNT(*) AS total,
       SUM(CASE WHEN u.unlock_id IS NOT NULL THEN 1 ELSE 0 END) AS unlocked
     FROM rooms r
     LEFT JOIN unlock_states u ON u.museum_id = r.museum_id AND u.unlock_id = r.room_type
     WHERE r.museum_id = ?`,
  )
    .bind(museumId)
    .first<{ total: number; unlocked: number | null }>();
  return { total: row?.total ?? 0, unlocked: row?.unlocked ?? 0 };
}