export type DoorSide = "n" | "s" | "e" | "w";

export interface DoorDef {
  side: DoorSide;
  /** 部屋の中心からの距離（n/s は x、e/w は z） */
  at: number;
  width: number;
}

export interface FixtureDef {
  type: "bench" | "desk" | "rug";
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

export interface RoomLayout {
  roomType: string;
  center: [number, number];
  width: number;
  depth: number;
  height: number;
  doors: DoorDef[];
  fixtures: FixtureDef[];
  floorColor: string;
  wallColor: string;
  ceilingColor: string;
}

export const WALL_THICKNESS = 0.24;

/**
 * 部屋の配置。スロットの座標は D1 に持つ（部屋ローカル座標）ので、
 * ここでは「部屋をどこに置くか」と「壁・建具」だけを決める。
 */
export const MUSEUM_LAYOUT: Record<string, RoomLayout> = {
  room_entrance: {
    roomType: "room_entrance",
    center: [0, 0],
    width: 12,
    depth: 9,
    height: 3.4,
    // 北側は小さな美術館、西側は思い出の展示室の壁が覆うため、開口として扱う
    doors: [
      { side: "n", at: 0, width: 12 },
      { side: "w", at: 0, width: 9 },
    ],
    fixtures: [
      { type: "rug", x: 0, z: 0.8, width: 4.2, depth: 2.8, height: 0.02 },
      { type: "desk", x: -3.9, z: -2.9, width: 1.8, depth: 0.8, height: 1.0 },
    ],
    floorColor: "#7a5a42",
    wallColor: "#efe7da",
    ceilingColor: "#ded2c1",
  },
  room_gallery_small: {
    roomType: "room_gallery_small",
    center: [0, -10],
    width: 16,
    depth: 11,
    height: 3.9,
    doors: [{ side: "s", at: 0, width: 3.4 }],
    fixtures: [{ type: "bench", x: 0, z: -10, width: 3.2, depth: 0.7, height: 0.45 }],
    floorColor: "#6b5039",
    wallColor: "#f1eae0",
    ceilingColor: "#e3d8c8",
  },
  room_memory: {
    roomType: "room_memory",
    center: [-13, 0],
    width: 14,
    depth: 10,
    height: 3.6,
    // 東側（エントランス）から入る。西壁は思い出の写真を並べる
    doors: [{ side: "e", at: 0, width: 3.4 }],
    fixtures: [
      { type: "bench", x: -13, z: 0, width: 2.6, depth: 0.7, height: 0.45 },
      { type: "rug", x: -13, z: 0, width: 3.6, depth: 2.6, height: 0.02 },
    ],
    floorColor: "#6f5540",
    wallColor: "#f2ebe1",
    ceilingColor: "#e4d9c9",
  },
};

export interface WallBox {
  x: number;
  z: number;
  width: number;
  depth: number;
}

function subtractHoles(start: number, end: number, holes: Array<[number, number]>): Array<[number, number]> {
  let segments: Array<[number, number]> = [[start, end]];

  for (const [holeStart, holeEnd] of holes) {
    const next: Array<[number, number]> = [];
    for (const [segStart, segEnd] of segments) {
      if (holeEnd <= segStart || holeStart >= segEnd) {
        next.push([segStart, segEnd]);
        continue;
      }
      if (holeStart > segStart) next.push([segStart, holeStart]);
      if (holeEnd < segEnd) next.push([holeEnd, segEnd]);
    }
    segments = next;
  }

  return segments.filter(([segStart, segEnd]) => segEnd - segStart > 0.01);
}

/** 壁を AABB の配列にする。描画と衝突判定で同じ配列を使う。 */
export function buildWalls(layout: RoomLayout): WallBox[] {
  const [cx, cz] = layout.center;
  const minX = cx - layout.width / 2;
  const maxX = cx + layout.width / 2;
  const minZ = cz - layout.depth / 2;
  const maxZ = cz + layout.depth / 2;
  const walls: WallBox[] = [];

  const holesFor = (side: DoorSide): Array<[number, number]> =>
    layout.doors
      .filter((door) => door.side === side)
      .map((door) => [door.at - door.width / 2, door.at + door.width / 2] as [number, number]);

  for (const [side, z] of [["n", minZ], ["s", maxZ]] as const) {
    for (const [start, end] of subtractHoles(-layout.width / 2, layout.width / 2, holesFor(side))) {
      walls.push({
        x: cx + (start + end) / 2,
        z,
        width: end - start,
        depth: WALL_THICKNESS,
      });
    }
  }

  for (const [side, x] of [["e", maxX], ["w", minX]] as const) {
    for (const [start, end] of subtractHoles(-layout.depth / 2, layout.depth / 2, holesFor(side))) {
      walls.push({
        x,
        z: cz + (start + end) / 2,
        width: WALL_THICKNESS,
        depth: end - start,
      });
    }
  }

  return walls;
}

export function buildColliders(): WallBox[] {
  const walls = Object.values(MUSEUM_LAYOUT).flatMap(buildWalls);
  const fixtures = Object.values(MUSEUM_LAYOUT).flatMap((layout) =>
    layout.fixtures
      .filter((fixture) => fixture.type !== "rug")
      .map((fixture) => ({
        x: layout.center[0] + fixture.x,
        z: layout.center[1] + fixture.z,
        width: fixture.width,
        depth: fixture.depth,
      })),
  );
  return [...walls, ...fixtures];
}