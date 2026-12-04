export interface WorldAreaDef {
  key: string;
  name: string;
  order: number;
  description: string;
}

export const WORLD_AREAS: readonly WorldAreaDef[] = [
  { key: "home", name: "マイホーム", order: 0, description: "家族の写真と絵を飾る家" },
  { key: "garden", name: "庭", order: 1, description: "発見と工作が増えていく庭" },
  { key: "art_town", name: "アートタウン", order: 2, description: "絵と工作が並ぶ通り" },
  { key: "memory_forest", name: "思い出の森", order: 3, description: "写真が実る木々" },
  { key: "discovery_isle", name: "発見の島", order: 4, description: "自然の記録が集まる島" },
] as const;

export type ObjectType =
  | "framed_art"
  | "craft_stand"
  | "plant"
  | "flower"
  | "photo_ornament"
  | "signpost";

export interface WorldAnchor {
  key: string;
  areaKey: string;
  objectType: ObjectType;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

function anchorsOf(
  prefix: string,
  areaKey: string,
  objectType: ObjectType,
  points: Array<[number, number, number, number?]>,
): WorldAnchor[] {
  return points.map(([x, y, z, rotY], index) => ({
    key: `${prefix}_${String(index + 1).padStart(2, "0")}`,
    areaKey,
    objectType,
    x,
    y,
    z,
    rotY: rotY ?? 0,
  }));
}

/**
 * 世界の配置候補。家は (0,-6) を中心に 8×6、正面が +z。
 * 庭は z=0〜12、x=-10〜10。木は (7, 1)。
 */
export const WORLD_ANCHORS: readonly WorldAnchor[] = [
  ...anchorsOf("home_wall", "home", "framed_art", [
    [-3.0, 1.75, -2.9],
    [-1.6, 1.75, -2.9],
    [1.6, 1.75, -2.9],
    [3.0, 1.75, -2.9],
    [-3.0, 2.8, -2.9],
    [-1.6, 2.8, -2.9],
    [1.6, 2.8, -2.9],
    [3.0, 2.8, -2.9],
  ]),
  ...anchorsOf("garden_stand", "garden", "craft_stand", [
    [-6.0, 0, 10.4],
    [-4.6, 0, 10.4],
    [2.6, 0, 10.4],
    [4.2, 0, 10.4],
    [-7.4, 0, 8.4],
    [6.0, 0, 10.2],
  ]),
  ...anchorsOf("garden_plant", "garden", "plant", [
    [-8.0, 0, 3.0],
    [-7.0, 0, 5.0],
    [-6.2, 0, 7.5],
    [-8.5, 0, 9.0],
    [-4.5, 0, 9.5],
    [8.0, 0, 3.5],
    [7.5, 0, 6.0],
    [9.0, 0, 8.5],
    [5.0, 0, 9.5],
    [-2.5, 0, 10.5],
    [9.2, 0, 11.0],
    [-9.2, 0, 11.0],
  ]),
  ...anchorsOf("garden_flower", "garden", "flower", [
    [-4.8, 0, 3.2],
    [-3.6, 0, 4.6],
    [-5.4, 0, 6.0],
    [-3.0, 0, 7.2],
    [3.4, 0, 4.2],
    [4.8, 0, 5.6],
    [3.0, 0, 7.4],
    [5.6, 0, 8.4],
    [-2.2, 0, 2.4],
    [2.4, 0, 2.8],
  ]),
  ...anchorsOf("tree_ornament", "garden", "photo_ornament", [
    [6.4, 2.4, 0.4],
    [7.6, 2.6, 0.5],
    [6.8, 2.9, 1.4],
    [7.4, 3.2, 0.0],
    [6.2, 2.8, -0.4],
    [7.8, 3.0, 1.0],
    [7.0, 2.5, -0.6],
    [7.2, 3.3, 1.6],
  ]),
  // アートタウン：広場の壁と床
  ...anchorsOf("art_wall", "art_town", "framed_art", [
    [-5.4, 1.9, -5.9],
    [-3.6, 1.9, -5.9],
    [-1.8, 1.9, -5.9],
    [0, 1.9, -5.9],
    [1.8, 1.9, -5.9],
    [3.6, 1.9, -5.9],
    [5.4, 1.9, -5.9],
    [-5.4, 3.0, -5.9],
    [-3.6, 3.0, -5.9],
    [-1.8, 3.0, -5.9],
    [0, 3.0, -5.9],
    [1.8, 3.0, -5.9],
  ]),
  ...anchorsOf("art_stand", "art_town", "craft_stand", [
    [-5.5, 0, 0.5],
    [-2.5, 0, 1.2],
    [2.5, 0, 1.2],
    [5.5, 0, 0.5],
    [-4.0, 0, 3.4],
    [4.0, 0, 3.4],
  ]),
  // 思い出の森：3本の木のまわり
  ...anchorsOf("forest_ornament", "memory_forest", "photo_ornament", [
    [-5.2, 1.7, 1.4],
    [-2.9, 1.7, 1.4],
    [-5.2, 2.1, 1.4],
    [-2.9, 2.1, 1.4],
    [-1.0, 1.7, 0.9],
    [1.0, 1.7, 0.9],
    [-1.0, 2.1, 0.9],
    [1.0, 2.1, 0.9],
    [2.9, 1.7, 1.4],
    [5.2, 1.7, 1.4],
    [2.9, 2.1, 1.4],
    [5.2, 2.1, 1.4],
  ]),
  // 発見の島：植物と花
  ...anchorsOf("isle_plant", "discovery_isle", "plant", [
    [-5.0, 0, 1.0],
    [-3.4, 0, 3.2],
    [-4.6, 0, 5.4],
    [5.0, 0, 1.2],
    [3.6, 0, 3.4],
    [4.8, 0, 5.2],
    [0.4, 0, 6.0],
    [-1.2, 0, 4.0],
  ]),
  ...anchorsOf("isle_flower", "discovery_isle", "flower", [
    [-2.6, 0, 1.6],
    [-1.4, 0, 2.8],
    [2.4, 0, 1.8],
    [1.2, 0, 3.0],
    [0.2, 0, 2.2],
    [-3.8, 0, 6.2],
    [3.8, 0, 6.0],
    [0, 0, 5.0],
  ]),
  ...anchorsOf("path_sign", "garden", "signpost", [
    [-3.4, 0, 4.6],
    [-3.4, 0, 7.8],
    [3.4, 0, 5.6],
    [3.4, 0, 8.8],
  ]),
];

export const OBJECT_LABELS: Record<ObjectType, string> = {
  framed_art: "額縁",
  craft_stand: "工作の展示台",
  plant: "植物",
  flower: "花",
  photo_ornament: "思い出の飾り",
  signpost: "道しるべ",
};

export interface ObjectRule {
  objectType: ObjectType;
  areaKey: string;
}

/** カテゴリごとに生成する物体。1記録から複数生成できる。 */
export const OBJECT_RULES: Record<string, readonly ObjectRule[]> = {
  drawing: [
    { objectType: "framed_art", areaKey: "home" },
    { objectType: "framed_art", areaKey: "art_town" },
  ],
  craft: [
    { objectType: "craft_stand", areaKey: "garden" },
    { objectType: "craft_stand", areaKey: "art_town" },
  ],
  nature: [
    { objectType: "plant", areaKey: "garden" },
    { objectType: "flower", areaKey: "garden" },
    { objectType: "plant", areaKey: "discovery_isle" },
    { objectType: "flower", areaKey: "discovery_isle" },
  ],
  memory: [
    { objectType: "photo_ornament", areaKey: "garden" },
    { objectType: "photo_ornament", areaKey: "memory_forest" },
  ],
  words: [{ objectType: "signpost", areaKey: "garden" }],
};

export function objectRulesFor(categoryKey: string): readonly ObjectRule[] {
  return OBJECT_RULES[categoryKey] ?? [{ objectType: "framed_art", areaKey: "home" }];
}

export interface WorldMetrics {
  total: number;
  art_count: number;
  nature_count: number;
  memory_count: number;
  words_count: number;
  drawing_count: number;
  craft_count: number;
  video_count: number;
}

export function buildWorldMetrics(rows: ReadonlyArray<{ categoryKey: string; count: number }>): WorldMetrics {
  const byKey: Record<string, number> = {};
  let total = 0;
  for (const row of rows) {
    byKey[row.categoryKey] = (byKey[row.categoryKey] ?? 0) + row.count;
    total += row.count;
  }

  return {
    total,
    drawing_count: byKey.drawing ?? 0,
    craft_count: byKey.craft ?? 0,
    art_count: (byKey.drawing ?? 0) + (byKey.craft ?? 0),
    nature_count: byKey.nature ?? 0,
    memory_count: byKey.memory ?? 0,
    words_count: byKey.words ?? 0,
    video_count: byKey.video ?? 0,
  };
}

export type UnlockRule = { type: "initial" } | { type: "metric"; metric: keyof WorldMetrics; gte: number };

export function evaluateUnlockRule(rule: UnlockRule, metrics: WorldMetrics): boolean {
  if (rule.type === "initial") return true;
  return (metrics[rule.metric] ?? 0) >= rule.gte;
}

export function unlockProgress(rule: UnlockRule, metrics: WorldMetrics): { current: number; target: number | null } {
  if (rule.type === "initial") return { current: 1, target: null };
  return { current: metrics[rule.metric] ?? 0, target: rule.gte };
}

/** アンカーが埋まったときの追加位置。世界が止まらないようにする。 */
export function fallbackPosition(objectType: ObjectType, overflowIndex: number): { x: number; y: number; z: number; rotY: number } {
  const column = overflowIndex % 6;
  const row = Math.floor(overflowIndex / 6);

  switch (objectType) {
    case "framed_art":
      return { x: -4.6 + column * 1.5, y: 2.0, z: -2.9 - row * 0.02, rotY: 0 };
    case "craft_stand":
      return { x: -8.6 + column * 1.6, y: 0, z: 12.6 + row * 1.6, rotY: 0 };
    case "plant":
      return { x: -9.6 + column * 3.4, y: 0, z: 13.4 + row * 2.2, rotY: 0 };
    case "flower":
      return { x: -8.8 + column * 3.2, y: 0, z: 12.2 + row * 1.8, rotY: 0 };
    case "photo_ornament":
      return { x: 6.2 + (column % 4) * 0.55, y: 2.2 + row * 0.35, z: -0.2 + Math.floor(column / 4) * 0.7, rotY: 0 };
    case "signpost":
      return { x: -2.4 + column * 0.9, y: 0, z: 9.6 + row * 1.2, rotY: 0 };
  }
}