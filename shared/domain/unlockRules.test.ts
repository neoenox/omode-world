import { describe, expect, it } from "vitest";
import { countByCategory, evaluateAll, evaluateRule, UNLOCK_RULES } from "./unlockRules";

describe("unlockRules", () => {
  it("初期開放の2室は常に開放されている", () => {
    const stats = { total: 0, byCategory: {}, byGroup: {}, distinctCategories: 0 };
    const entrance = UNLOCK_RULES.find((rule) => rule.id === "room_entrance")!;
    const gallery = UNLOCK_RULES.find((rule) => rule.id === "room_gallery_small")!;
    expect(evaluateRule(entrance, stats)).toBe(true);
    expect(evaluateRule(gallery, stats)).toBe(true);
  });

  it("5点で思い出の展示室が開放される", () => {
    const rule = UNLOCK_RULES.find((r) => r.id === "room_memory")!;
    expect(evaluateRule(rule, { total: 4, byCategory: {}, byGroup: {}, distinctCategories: 1 })).toBe(false);
    expect(evaluateRule(rule, { total: 5, byCategory: {}, byGroup: {}, distinctCategories: 1 })).toBe(true);
  });

  it("カテゴリ条件は該当カテゴリだけを数える", () => {
    const rule = UNLOCK_RULES.find((r) => r.id === "room_nature")!;
    expect(evaluateRule(rule, { total: 10, byCategory: { nature: 2 }, byGroup: {}, distinctCategories: 2 })).toBe(false);
    expect(evaluateRule(rule, { total: 10, byCategory: { nature: 3 }, byGroup: {}, distinctCategories: 2 })).toBe(true);
  });

  it("グループ条件は絵と工作の合計", () => {
    const rule = UNLOCK_RULES.find((r) => r.id === "room_art")!;
    expect(evaluateRule(rule, { total: 9, byCategory: {}, byGroup: { art: 9 }, distinctCategories: 2 })).toBe(false);
    expect(evaluateRule(rule, { total: 10, byCategory: {}, byGroup: { art: 10 }, distinctCategories: 2 })).toBe(true);
  });

  it("特別展示室は合計とカテゴリ種別の両方が必要", () => {
    const rule = UNLOCK_RULES.find((r) => r.id === "room_special")!;
    expect(evaluateRule(rule, { total: 20, byCategory: {}, byGroup: {}, distinctCategories: 2 })).toBe(false);
    expect(evaluateRule(rule, { total: 19, byCategory: {}, byGroup: {}, distinctCategories: 3 })).toBe(false);
    expect(evaluateRule(rule, { total: 20, byCategory: {}, byGroup: {}, distinctCategories: 3 })).toBe(true);
  });

  it("集計はカテゴリとグループを同時に数える", () => {
    const stats = countByCategory([
      { categoryKey: "drawing", groupKey: "art" },
      { categoryKey: "craft", groupKey: "art" },
      { categoryKey: "nature", groupKey: "nature" },
    ]);
    expect(stats.total).toBe(3);
    expect(stats.byCategory.drawing).toBe(1);
    expect(stats.byGroup.art).toBe(2);
    expect(stats.distinctCategories).toBe(3);
  });

  it("全ルールを評価できる", () => {
    const result = evaluateAll({ total: 20, byCategory: { nature: 3 }, byGroup: { art: 10 }, distinctCategories: 3 });
    expect(result.every((entry) => entry.unlocked)).toBe(true);
  });
});