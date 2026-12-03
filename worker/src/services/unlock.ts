import type { Env } from "../types";
import {
  evaluateRule,
  UNLOCK_RULES,
  type UnlockRule,
  type UnlockStats,
} from "@shared/domain/unlockRules";
import { progressFor } from "@shared/domain/unlockProgress";
import { nowIso } from "../lib/clock";
import { countAllExhibits, countByCategory } from "../repositories/exhibitRepo";
import { insertUnlockStates, upsertProgress } from "../repositories/unlockRepo";

export async function buildUnlockStats(env: Env, museumId: string): Promise<UnlockStats> {
  const [rows, total] = await Promise.all([
    countByCategory(env, museumId),
    countAllExhibits(env, museumId),
  ]);

  const byCategory: Record<string, number> = {};
  const byGroup: Record<string, number> = {};

  for (const row of rows) {
    byCategory[row.category_key] = row.count;
    byGroup[row.group_key] = (byGroup[row.group_key] ?? 0) + row.count;
  }

  return { total, byCategory, byGroup, distinctCategories: rows.length };
}

/**
 * 展示物の書き込み後に呼ぶ。新規に開放された展示室だけを返すので、
 * 演出はこの戻り値だけを契機にする（二重表示を防ぐ）。
 */
export async function evaluateUnlocks(env: Env, museumId: string): Promise<UnlockRule[]> {
  const stats = await buildUnlockStats(env, museumId);
  const now = nowIso();
  const ready = UNLOCK_RULES.filter((rule) => evaluateRule(rule, stats));

  const newly = await insertUnlockStates(env, museumId, ready, now);

  for (const rule of UNLOCK_RULES) {
    const progress = progressFor(rule.condition, stats);
    await upsertProgress(env, museumId, {
      unlockId: rule.id,
      value: progress.current,
      now,
    });
  }

  return newly;
}