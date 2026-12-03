import type { Env } from "../types";

export interface RoomRow {
  id: string;
  room_type: string;
  name: string;
  is_premium: number;
  floor_id: string;
  display_order: number;
  unlocked_at: string | null;
}

export async function listRooms(env: Env, museumId: string): Promise<RoomRow[]> {
  const result = await env.DB.prepare(
    `SELECT r.id, r.room_type, r.name, r.is_premium, r.floor_id, r.display_order,
            u.unlocked_at
       FROM rooms r
       LEFT JOIN unlock_states u ON u.museum_id = r.museum_id AND u.unlock_id = r.room_type
      WHERE r.museum_id = ?
      ORDER BY r.display_order ASC`,
  )
    .bind(museumId)
    .all<RoomRow>();
  return result.results;
}

export async function insertRoom(
  env: Env,
  input: {
    id: string;
    museumId: string;
    roomType: string;
    name: string;
    isPremium: boolean;
    displayOrder: number;
    now: string;
  },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO rooms (id, museum_id, room_type, name, is_premium, floor_id, display_order, created_at)
     VALUES (?, ?, ?, ?, ?, 'f1', ?, ?)`,
  )
    .bind(
      input.id,
      input.museumId,
      input.roomType,
      input.name,
      input.isPremium ? 1 : 0,
      input.displayOrder,
      input.now,
    )
    .run();
}

export async function insertSlot(
  env: Env,
  input: {
    id: string;
    roomId: string;
    slotKey: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    displayType: "frame" | "pedestal" | "panel" | "text";
  },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO room_slots (id, room_id, slot_key, pos_x, pos_y, pos_z, rot_y, display_type, capacity)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
  )
    .bind(input.id, input.roomId, input.slotKey, input.x, input.y, input.z, input.rotY, input.displayType)
    .run();
}