import type { WallBox } from "../museumLayout";

export const WORLD_LAYOUT = {
  ground: 64,
  house: { x: 0, z: -6, width: 8, depth: 6, height: 3.4 },
  tree: { x: 7, z: 1, trunkRadius: 0.35, trunkHeight: 2.8 },
  path: { width: 1.9, from: 11, to: -3 },
  fence: { z: 12.5, xMin: -11, xMax: 11 },
};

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