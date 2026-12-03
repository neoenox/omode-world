import { describe, expect, it } from "vitest";
import {
  buildWorldMetrics,
  evaluateUnlockRule,
  objectRulesFor,
  unlockProgress,
  WORLD_ANCHORS,
  fallbackPosition,
} from "./world";

describe("world", () => {
  it("カテゴリの件数から指標を組み立てる", () => {
    const metrics = buildWorldMetrics([
      { categoryKey: "drawing", count: 3 },
      { categoryKey: "craft", count: 2 },
      { categoryKey: "nature", count: 1 },
    ]);
    expect(metrics.total).toBe(6);
    expect(metrics.art_count).toBe(5);
    expect(metrics.nature_count).toBe(1);
    expect(metrics.video_count).toBe(0);
  });

  it("初期開放は常に真", () => {
    const metrics = buildWorldMetrics([]);
    expect(evaluateUnlockRule({ type: "initial" }, metrics)).toBe(true);
  });

  it("指標条件を評価できる", () => {
    const rule = { type: "metric" as const, metric: "art_count" as const, gte: 3 };
    expect(evaluateUnlockRule(rule, buildWorldMetrics([{ categoryKey: "drawing", count: 2 }]))).toBe(false);
    expect(evaluateUnlockRule(rule, buildWorldMetrics([{ categoryKey: "drawing", count: 3 }]))).toBe(true);
  });

  it("進捗を返す", () => {
    const rule = { type: "metric" as const, metric: "total" as const, gte: 5 };
    expect(unlockProgress(rule, buildWorldMetrics([{ categoryKey: "drawing", count: 2 }]))).toEqual({
      current: 2,
      target: 5,
    });
  });

  it("絵は家とアートタウン、自然は庭と発見の島に生成する", () => {
    expect(objectRulesFor("drawing")).toEqual([
      { objectType: "framed_art", areaKey: "home" },
      { objectType: "framed_art", areaKey: "art_town" },
    ]);
    expect(objectRulesFor("nature")).toHaveLength(4);
    expect(objectRulesFor("nature").map((rule) => rule.areaKey)).toEqual([
      "garden",
      "garden",
      "discovery_isle",
      "discovery_isle",
    ]);
    expect(objectRulesFor("unknown")).toEqual([{ objectType: "framed_art", areaKey: "home" }]);
  });

  it("エリアごとのアンカーが存在する", () => {
    for (const areaKey of ["home", "garden", "art_town", "memory_forest", "discovery_isle"]) {
      expect(WORLD_ANCHORS.some((anchor) => anchor.areaKey === areaKey)).toBe(true);
    }
  });

  it("アンカーは種類ごとに重複しないキーを持つ", () => {
    const keys = WORLD_ANCHORS.map((anchor) => anchor.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(WORLD_ANCHORS.every((anchor) => Number.isFinite(anchor.x))).toBe(true);
  });

  it("フォールバック位置は決定的", () => {
    expect(fallbackPosition("plant", 0)).toEqual(fallbackPosition("plant", 0));
    expect(fallbackPosition("plant", 0)).not.toEqual(fallbackPosition("plant", 1));
  });
});