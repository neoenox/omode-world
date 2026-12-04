import type { Env } from "../types";

export interface ChildRow {
  id: string;
  display_name: string;
  birth_date: string;
  sort_order: number;
}

export async function listChildren(env: Env, museumId: string): Promise<ChildRow[]> {
  const result = await env.DB.prepare(
    `SELECT id, display_name, birth_date, sort_order
       FROM children WHERE museum_id = ? AND deleted_at IS NULL
      ORDER BY sort_order ASC, created_at ASC`,
  )
    .bind(museumId)
    .all<ChildRow>();
  return result.results;
}

export async function findChild(env: Env, museumId: string, id: string): Promise<ChildRow | null> {
  return env.DB.prepare(
    `SELECT id, display_name, birth_date, sort_order
       FROM children WHERE museum_id = ? AND id = ? AND deleted_at IS NULL`,
  )
    .bind(museumId, id)
    .first<ChildRow>();
}

export async function insertChild(
  env: Env,
  input: {
    id: string;
    museumId: string;
    displayName: string;
    birthDate: string;
    sortOrder: number;
    now: string;
  },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO children (id, museum_id, display_name, birth_date, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(input.id, input.museumId, input.displayName, input.birthDate, input.sortOrder, input.now, input.now)
    .run();
}

export async function updateChild(
  env: Env,
  museumId: string,
  id: string,
  input: { displayName?: string; birthDate?: string; now: string },
): Promise<boolean> {
  const assignments: string[] = [];
  const values: unknown[] = [];

  if (input.displayName !== undefined) {
    assignments.push("display_name = ?");
    values.push(input.displayName);
  }
  if (input.birthDate !== undefined) {
    assignments.push("birth_date = ?");
    values.push(input.birthDate);
  }

  if (assignments.length === 0) return true;

  assignments.push("updated_at = ?");
  values.push(input.now, museumId, id);

  const result = await env.DB.prepare(
    `UPDATE children SET ${assignments.join(", ")}
      WHERE museum_id = ? AND id = ? AND deleted_at IS NULL`,
  )
    .bind(...values)
    .run();

  return (result.meta.changes ?? 0) > 0;
}
export async function softDeleteChild(
  env: Env,
  museumId: string,
  id: string,
  now: string,
): Promise<boolean> {
  const result = await env.DB.prepare(
    "UPDATE children SET deleted_at = ?, updated_at = ? WHERE museum_id = ? AND id = ? AND deleted_at IS NULL",
  )
    .bind(now, now, museumId, id)
    .run();
  return (result.meta.changes ?? 0) > 0;
}
