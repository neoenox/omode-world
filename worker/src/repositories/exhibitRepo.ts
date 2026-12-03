import type { Env } from "../types";
import type { CategoryKey } from "@shared/domain/categories";

export interface ExhibitRow {
  id: string;
  title: string;
  category_key: string;
  category_name: string;
  event_date: string;
  child_id: string | null;
  birth_date: string | null;
  thumb_id: string | null;
}

const SELECT_COLUMNS = `
  e.id, e.title, c.category_key, c.name AS category_name, e.event_date, e.child_id,
  ch.birth_date,
  (SELECT m.id FROM media_assets m
    WHERE m.exhibit_id = e.id AND m.deleted_at IS NULL AND m.status = 'ready' AND m.media_type = 'image'
    ORDER BY CASE m.role WHEN 'hero' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, m.sort_order, m.created_at
    LIMIT 1) AS thumb_id
`;

export async function listExhibits(
  env: Env,
  museumId: string,
  options: { limit: number; cursor?: { eventDate: string; id: string } | null; categoryKey?: string; childId?: string },
): Promise<ExhibitRow[]> {
  const conditions = ["e.museum_id = ?", "e.deleted_at IS NULL"];
  const values: unknown[] = [museumId];

  if (options.categoryKey) {
    conditions.push("c.category_key = ?");
    values.push(options.categoryKey);
  }
  if (options.childId) {
    conditions.push("e.child_id = ?");
    values.push(options.childId);
  }
  if (options.cursor) {
    conditions.push("(e.event_date < ? OR (e.event_date = ? AND e.id < ?))");
    values.push(options.cursor.eventDate, options.cursor.eventDate, options.cursor.id);
  }

  values.push(options.limit);

  const result = await env.DB.prepare(
    `SELECT ${SELECT_COLUMNS}
       FROM exhibits e
       JOIN categories c ON c.id = e.category_id
       LEFT JOIN children ch ON ch.id = e.child_id
      WHERE ${conditions.join(" AND ")}
      ORDER BY e.event_date DESC, e.id DESC
      LIMIT ?`,
  )
    .bind(...values)
    .all<ExhibitRow>();

  return result.results;
}

export async function findExhibit(env: Env, museumId: string, id: string): Promise<ExhibitRow | null> {
  return env.DB.prepare(
    `SELECT ${SELECT_COLUMNS}
       FROM exhibits e
       JOIN categories c ON c.id = e.category_id
       LEFT JOIN children ch ON ch.id = e.child_id
      WHERE e.museum_id = ? AND e.id = ? AND e.deleted_at IS NULL`,
  )
    .bind(museumId, id)
    .first<ExhibitRow>();
}

export interface CategoryCountRow {
  category_key: CategoryKey;
  group_key: string;
  count: number;
}

export async function countByCategory(env: Env, museumId: string): Promise<CategoryCountRow[]> {
  const result = await env.DB.prepare(
    `SELECT c.category_key, c.group_key, COUNT(*) AS count
       FROM exhibits e
       JOIN categories c ON c.id = e.category_id
      WHERE e.museum_id = ? AND e.deleted_at IS NULL
      GROUP BY c.category_key, c.group_key`,
  )
    .bind(museumId)
    .all<CategoryCountRow>();
  return result.results;
}

export async function countAllExhibits(env: Env, museumId: string): Promise<number> {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM exhibits WHERE museum_id = ? AND deleted_at IS NULL",
  )
    .bind(museumId)
    .first<{ count: number }>();
  return row?.count ?? 0;
}