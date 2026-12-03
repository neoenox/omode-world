import { type UnlockCondition, type UnlockStats } from "./unlockRules";

export interface UnlockProgress {
  current: number;
  target: number | null;
  satisfied: boolean;
}

function sumCounts(keys: readonly string[], counts: Record<string, number>): number {
  return keys.reduce((total, key) => total + (counts[key] ?? 0), 0);
}

function ratio(progress: UnlockProgress): number {
  if (progress.target === null || progress.target === 0) return 1;
  return progress.current / progress.target;
}

/** 「あと何点か」を出すための現在値と目標値。 */
export function progressFor(condition: UnlockCondition, stats: UnlockStats): UnlockProgress {
  switch (condition.type) {
    case "initial":
      return { current: 1, target: null, satisfied: true };
    case "total":
      return {
        current: stats.total,
        target: condition.gte,
        satisfied: stats.total >= condition.gte,
      };
    case "category": {
      const current = sumCounts(condition.keys, stats.byCategory);
      return { current, target: condition.gte, satisfied: current >= condition.gte };
    }
    case "group": {
      const current = sumCounts(condition.keys, stats.byGroup);
      return { current, target: condition.gte, satisfied: current >= condition.gte };
    }
    case "distinctCategories":
      return {
        current: stats.distinctCategories,
        target: condition.gte,
        satisfied: stats.distinctCategories >= condition.gte,
      };
    case "all": {
      const entries = condition.conditions.map((child) => progressFor(child, stats));
      const unmet = entries.find((entry) => !entry.satisfied);
      return unmet ?? entries[entries.length - 1] ?? { current: 0, target: null, satisfied: true };
    }
    case "any": {
      const entries = condition.conditions.map((child) => progressFor(child, stats));
      const met = entries.find((entry) => entry.satisfied);
      if (met) return met;
      return entries.reduce((best, entry) => (ratio(entry) > ratio(best) ? entry : best));
    }
  }
}