import type { WorldObject } from "@shared/types/world";

export interface RevealTarget {
  objectId: string;
  objectType: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  /** 注視する高さ（物体の中心あたり） */
  targetY: number;
  /** カメラと物体の距離 */
  distance: number;
  /** カメラの高さ */
  endY: number;
}

const TARGET_CENTER: Record<string, number> = {
  framed_art: 0,
  craft_stand: 0.9,
  plant: 0.5,
  flower: 0.35,
  photo_ornament: 0,
  signpost: 1.1,
};

const TARGET_DISTANCE: Record<string, number> = {
  framed_art: 3.4,
  craft_stand: 3.0,
  plant: 2.4,
  flower: 2.1,
  photo_ornament: 2.8,
  signpost: 2.8,
};

export function buildRevealTarget(object: WorldObject): RevealTarget {
  const center = TARGET_CENTER[object.objectType] ?? 0.6;
  const distance = TARGET_DISTANCE[object.objectType] ?? 3.0;
  const targetY = object.y + center;
  return {
    objectId: object.id,
    objectType: object.objectType,
    x: object.x,
    y: object.y,
    z: object.z,
    rotY: object.rotY,
    targetY,
    distance,
    // 地面に生えるものは少し見下ろし、壁や木のものはほぼ正面から
    endY: Math.min(Math.max(targetY + 0.45, 1.1), 2.4),
  };
}

/** カメラの終点。物体の正面（rotY の向き）から distance だけ離れた位置 */
export function revealEndPosition(target: RevealTarget): [number, number, number] {
  const fx = Math.sin(target.rotY);
  const fz = Math.cos(target.rotY);
  return [target.x + fx * target.distance, target.endY, target.z + fz * target.distance];
}
