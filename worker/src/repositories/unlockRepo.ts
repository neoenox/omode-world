import type { Env } from "../types";
import type { UnlockRule } from "@shared/domain/unlockRules";

export async function listUnlockStates(env: Env, museumId: string): Promise<Map<string, string>> {
  const result = await env.DB.prepare(
    "SELECT unlock_id, unlocked_at FROM unlock_states WHERE museum_id = ?",
  )
    .bind(museumId)
    .all<{ unlock_id: string; unlocked_at: string }>();
  return new Map(result.results.map((row) => [row.unlock_id, row.unlocked_at]));
}

/** 未開放のものだけ INSERT し、新規に開放された rule を返す。 */
export async function insertUnlockStates(
  env: Env,
  museumId: string,
  rules: readonly UnlockRule[],
  now: string,
): Promise<UnlockRule[]> {
  const newly: UnlockRule[] = [];

  for (const rule of rules) {
    const result = await env.DB.prepare(
      `INSERT INTO unlock_states (museum_id, unlock_id, rule_version, unlocked_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(museum_id, unlock_id) DO NOTHING`,
    )
      .bind(museumId, rule.id, rule.ruleVersion, now)
      .run();

    if ((result.meta.changes ?? 0) > 0) newly.push(rule);
  }

  return newly;
}

export async function upsertProgress(
  env: Env,
  museumId: string,
  entry: { unlockId: string; value: number; now: string },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO unlock_progress (museum_id, unlock_id, max_value, last_evaluated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(museum_id, unlock_id) DO UPDATE SET
       max_value = MAX(max_value, excluded.max_value),
       last_evaluated_at = excluded.last_evaluated_at`,
  )
    .bind(museumId, entry.unlockId, entry.value, entry.now)
    .run();
}