import type { CategoryKey } from "./categories";

export interface UnlockStats {
  total: number;
  byCategory: Record<string, number>;
  byGroup: Record<string, number>;
  distinctCategories: number;
}

export type UnlockCondition =
  | { type: "initial" }
  | { type: "total"; gte: number }
  | { type: "category"; keys: readonly string[]; gte: number }
  | { type: "group"; keys: readonly string[]; gte: number }
  | { type: "distinctCategories"; gte: number }
  | { type: "all"; conditions: readonly UnlockCondition[] }
  | { type: "any"; conditions: readonly UnlockCondition[] };

export interface UnlockRule {
  /** unlock_states.unlock_id と対応する安定 ID */
  id: string;
  /** rooms.room_type と対応する */
  roomType: string;
  /** 条件を変更したら上げる。開放時の判定バージョンを記録する */
  ruleVersion: number;
  label: string;
  condition: UnlockCondition;
  /** 博物館の作成時に開放済みにする */
  initial: boolean;
}

export const UNLOCK_RULES: readonly UnlockRule[] = [
  {
    id: "room_entrance",
    roomType: "room_entrance",
    ruleVersion: 1,
    label: "エントランス",
    condition: { type: "initial" },
    initial: true,
  },
  {
    id: "room_gallery_small",
    roomType: "room_gallery_small",
    ruleVersion: 1,
    label: "小さな美術館",
    condition: { type: "initial" },
    initial: true,
  },
  {
    id: "room_memory",
    roomType: "room_memory",
    ruleVersion: 1,
    label: "思い出の展示室",
    condition: { type: "total", gte: 5 },
    initial: false,
  },
  {
    id: "room_nature",
    roomType: "room_nature",
    ruleVersion: 1,
    label: "自然科学展示室",
    condition: { type: "category", keys: ["nature"], gte: 3 },
    initial: false,
  },
  {
    id: "room_art",
    roomType: "room_art",
    ruleVersion: 1,
    label: "作品ギャラリー",
    condition: { type: "group", keys: ["art"], gte: 10 },
    initial: false,
  },
  {
    id: "room_special",
    roomType: "room_special",
    ruleVersion: 1,
    label: "特別展示室",
    condition: {
      type: "all",
      conditions: [
        { type: "total", gte: 20 },
        { type: "distinctCategories", gte: 3 },
      ],
    },
    initial: false,
  },
] as const;

function sumCounts(keys: readonly string[], counts: Record<string, number>): number {
  return keys.reduce((total, key) => total + (counts[key] ?? 0), 0);
}

export function evaluateCondition(condition: UnlockCondition, stats: UnlockStats): boolean {
  switch (condition.type) {
    case "initial":
      return true;
    case "total":
      return stats.total >= condition.gte;
    case "category":
      return sumCounts(condition.keys, stats.byCategory) >= condition.gte;
    case "group":
      return sumCounts(condition.keys, stats.byGroup) >= condition.gte;
    case "distinctCategories":
      return stats.distinctCategories >= condition.gte;
    case "all":
      return condition.conditions.every((child) => evaluateCondition(child, stats));
    case "any":
      return condition.conditions.some((child) => evaluateCondition(child, stats));
  }
}

export function evaluateRule(rule: UnlockRule, stats: UnlockStats): boolean {
  return evaluateCondition(rule.condition, stats);
}

export function evaluateAll(stats: UnlockStats): Array<{ rule: UnlockRule; unlocked: boolean }> {
  return UNLOCK_RULES.map((rule) => ({ rule, unlocked: evaluateRule(rule, stats) }));
}

export function emptyStats(): UnlockStats {
  return { total: 0, byCategory: {}, byGroup: {}, distinctCategories: 0 };
}

export function countByCategory(
  rows: ReadonlyArray<{ categoryKey: CategoryKey; groupKey: string }>,
): UnlockStats {
  const byCategory: Record<string, number> = {};
  const byGroup: Record<string, number> = {};

  for (const row of rows) {
    byCategory[row.categoryKey] = (byCategory[row.categoryKey] ?? 0) + 1;
    byGroup[row.groupKey] = (byGroup[row.groupKey] ?? 0) + 1;
  }

  return {
    total: rows.length,
    byCategory,
    byGroup,
    distinctCategories: Object.keys(byCategory).length,
  };
}