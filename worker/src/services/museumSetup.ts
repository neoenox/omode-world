import type { Env } from "../types";
import { UNLOCK_RULES } from "@shared/domain/unlockRules";
import { nowIso } from "../lib/clock";
import { ulid } from "../lib/ids";
import { insertRoom } from "../repositories/roomRepo";
import { insertMuseum } from "../repositories/museumRepo";
import { insertUnlockStates } from "../repositories/unlockRepo";

type DisplayType = "frame" | "pedestal" | "panel" | "text";

interface SlotSpec {
  key: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  displayType: DisplayType;
}

interface RoomSpec {
  roomType: string;
  name: string;
  displayOrder: number;
  width: number;
  depth: number;
  slotPrefix: string;
  displayType: DisplayType;
  y: number;
  /** 北・南・東・西の壁に置く数 */
  walls: [number, number, number, number];
}

const ROOM_SPECS: readonly RoomSpec[] = [
  {
    roomType: "room_entrance",
    name: "エントランス",
    displayOrder: 0,
    width: 12,
    depth: 9,
    slotPrefix: "ent",
    displayType: "text",
    y: 1.7,
    walls: [0, 0, 1, 0],
  },
  {
    roomType: "room_gallery_small",
    name: "小さな美術館",
    displayOrder: 10,
    width: 16,
    depth: 11,
    slotPrefix: "gal",
    displayType: "frame",
    y: 1.6,
    walls: [3, 3, 3, 3],
  },
  {
    roomType: "room_memory",
    name: "思い出の展示室",
    displayOrder: 20,
    width: 14,
    depth: 10,
    slotPrefix: "mem",
    displayType: "panel",
    y: 1.5,
    // 東壁は入口にするためスロットを置かない
    walls: [2, 2, 0, 2],
  },
];

function distribute(count: number, length: number, margin = 1.8): number[] {
  if (count <= 0) return [];
  const usable = Math.max(length - margin * 2, 0.2);
  const step = usable / count;
  return Array.from({ length: count }, (_, index) => -usable / 2 + step * (index + 0.5));
}

function buildSlots(spec: RoomSpec): SlotSpec[] {
  const slots: SlotSpec[] = [];
  const halfWidth = spec.width / 2 - 0.08;
  const halfDepth = spec.depth / 2 - 0.08;
  const [north, south, east, west] = spec.walls;

  distribute(north, spec.width).forEach((x, index) => {
    slots.push({
      key: `${spec.slotPrefix}_n_${String(index + 1).padStart(2, "0")}`,
      x,
      y: spec.y,
      z: -halfDepth,
      rotY: 0,
      displayType: spec.displayType,
    });
  });

  distribute(south, spec.width).forEach((x, index) => {
    slots.push({
      key: `${spec.slotPrefix}_s_${String(index + 1).padStart(2, "0")}`,
      x,
      y: spec.y,
      z: halfDepth,
      rotY: Math.PI,
      displayType: spec.displayType,
    });
  });

  distribute(east, spec.depth - 0.5).forEach((z, index) => {
    slots.push({
      key: `${spec.slotPrefix}_e_${String(index + 1).padStart(2, "0")}`,
      x: halfWidth,
      y: spec.y,
      z,
      rotY: -Math.PI / 2,
      displayType: spec.displayType,
    });
  });

  distribute(west, spec.depth - 0.5).forEach((z, index) => {
    slots.push({
      key: `${spec.slotPrefix}_w_${String(index + 1).padStart(2, "0")}`,
      x: -halfWidth,
      y: spec.y,
      z,
      rotY: Math.PI / 2,
      displayType: spec.displayType,
    });
  });

  return slots;
}

/** 博物館作成時に初期3室とスロットを作る（§9-2）。 */
export async function createDefaultRooms(env: Env, museumId: string): Promise<void> {
  const now = nowIso();

  for (const spec of ROOM_SPECS) {
    const roomId = ulid();
    await insertRoom(env, {
      id: roomId,
      museumId,
      roomType: spec.roomType,
      name: spec.name,
      isPremium: false,
      displayOrder: spec.displayOrder,
      now,
    });

    const slots = buildSlots(spec);
    await env.DB.batch(
      slots.map((slot) =>
        env.DB.prepare(
          `INSERT INTO room_slots (id, room_id, slot_key, pos_x, pos_y, pos_z, rot_y, display_type, capacity)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        ).bind(ulid(), roomId, slot.key, slot.x, slot.y, slot.z, slot.rotY, slot.displayType),
      ),
    );
  }

  await insertUnlockStates(
    env,
    museumId,
    UNLOCK_RULES.filter((rule) => rule.initial),
    now,
  );
}

export async function createMuseumForUser(
  env: Env,
  input: { userId: string; name: string },
): Promise<string> {
  const museumId = ulid();
  await insertMuseum(env, {
    id: museumId,
    ownerUserId: input.userId,
    name: input.name,
    now: nowIso(),
  });
  await createDefaultRooms(env, museumId);
  return museumId;
}