export const CATEGORY_KEYS = ["drawing", "craft", "nature", "memory", "words", "video"] as const;
export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export interface CategoryDefinition {
  key: CategoryKey;
  name: string;
  groupKey: "art" | "nature" | "memory" | "words" | "video";
  displayOrder: number;
}

export const CATEGORY_DEFINITIONS: readonly CategoryDefinition[] = [
  { key: "drawing", name: "お絵かき", groupKey: "art", displayOrder: 1 },
  { key: "craft", name: "工作", groupKey: "art", displayOrder: 2 },
  { key: "nature", name: "発見・自然", groupKey: "nature", displayOrder: 3 },
  { key: "memory", name: "思い出", groupKey: "memory", displayOrder: 4 },
  { key: "words", name: "言葉・エピソード", groupKey: "words", displayOrder: 5 },
  { key: "video", name: "動画", groupKey: "video", displayOrder: 6 },
] as const;

export function categoryByKey(key: string): CategoryDefinition | undefined {
  return CATEGORY_DEFINITIONS.find((category) => category.key === key);
}