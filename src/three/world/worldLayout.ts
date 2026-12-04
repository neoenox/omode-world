import type { WallBox } from "../museumLayout";

export const WORLD_LAYOUT = {
  ground: 64,
  house: { x: 0, z: -6, width: 8, depth: 6, height: 3.4 },
  tree: { x: 7, z: 1, trunkRadius: 0.35, trunkHeight: 2.8 },
  path: { width: 1.9, from: 11, to: -3 },
  fence: { z: 12.5, xMin: -11, xMax: 11 },
};

export interface AreaLayout {
  spawn: [number, number];
  orbit: [number, number, number];
  ground: number;
}

export const AREA_LAYOUT: Record<string, AreaLayout> = {
  home: { spawn: [0, 11], orbit: [8.8, 5.6, 10.4], ground: 64 },
  garden: { spawn: [0, 11], orbit: [8.8, 5.6, 10.4], ground: 64 },
  art_town: { spawn: [0, 9.5], orbit: [11, 7.5, 14], ground: 46 },
  memory_forest: { spawn: [0, 9], orbit: [11, 7.5, 13], ground: 44 },
  discovery_isle: { spawn: [0, 8.5], orbit: [10, 7, 12], ground: 70 },
  home_interior: { spawn: [0, 2.4], orbit: [0, 2.15, 2.85], ground: 12 },
};

export function buildAreaColliders(areaKey: string): WallBox[] {
  if (areaKey === "home_interior") {
    return [
      { x: 0, z: -3.5, width: 10, depth: 0.2 },
      { x: 0, z: 3.5, width: 10, depth: 0.2 },
      { x: -5, z: 0, width: 0.2, depth: 7 },
      { x: 5, z: 0, width: 0.2, depth: 7 },
      { x: 0, z: 0.8, width: 1.6, depth: 0.9 },
    ];
  }

  if (areaKey === "home" || areaKey === "garden") return buildWorldColliders();

  const size = AREA_LAYOUT[areaKey]?.ground ?? 40;
  const colliders: WallBox[] = [
    { x: -size / 2 + 1, z: 0, width: 0.4, depth: size },
    { x: size / 2 - 1, z: 0, width: 0.4, depth: size },
    { x: 0, z: -size / 2 + 1, width: size, depth: 0.4 },
    { x: 0, z: size / 2 - 1, width: size, depth: 0.4 },
  ];

  if (areaKey === "art_town") {
    colliders.push({ x: 0, z: -6.3, width: 17, depth: 0.5 });
    colliders.push({ x: -8.5, z: -1, width: 0.5, depth: 11 });
    colliders.push({ x: 8.5, z: -1, width: 0.5, depth: 11 });
  }

  if (areaKey === "memory_forest") {
    for (const [x, z] of [[-4, 0], [0, -1], [4, 0]] as const) {
      colliders.push({ x, z, width: 0.9, depth: 0.9 });
    }
  }

  return colliders;
}

export function buildWorldColliders(): WallBox[] {
  const { house, tree, fence, ground } = WORLD_LAYOUT;
  const colliders: WallBox[] = [
    { x: house.x, z: house.z, width: house.width, depth: house.depth },
    { x: tree.x, z: tree.z, width: tree.trunkRadius * 2.4, depth: tree.trunkRadius * 2.4 },
  ];

  // 奥の柵（通り抜け防止）
  colliders.push({ x: 0, z: fence.z, width: fence.xMax - fence.xMin, depth: 0.3 });
  // 左右の境界
  colliders.push({ x: -ground / 2 + 1, z: 0, width: 0.3, depth: ground });
  colliders.push({ x: ground / 2 - 1, z: 0, width: 0.3, depth: ground });

  return colliders;
}