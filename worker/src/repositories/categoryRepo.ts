import type { Env } from "../types";

export interface CategoryRow {
  id: string;
  category_key: string;
  name: string;
  group_key: string;
  display_order: number;
}

export async function listCategories(env: Env): Promise<CategoryRow[]> {
  const result = await env.DB.prepare(
    `SELECT id, category_key, name, group_key, display_order
       FROM categories WHERE is_active = 1 ORDER BY display_order ASC`,
  ).all<CategoryRow>();
  return result.results;
}

export async function findCategoryById(env: Env, id: string): Promise<CategoryRow | null> {
  return env.DB.prepare(
    "SELECT id, category_key, name, group_key, display_order FROM categories WHERE id = ?",
  )
    .bind(id)
    .first<CategoryRow>();
}

export async function findCategoryByKey(env: Env, key: string): Promise<CategoryRow | null> {
  return env.DB.prepare(
    "SELECT id, category_key, name, group_key, display_order FROM categories WHERE category_key = ?",
  )
    .bind(key)
    .first<CategoryRow>();
}