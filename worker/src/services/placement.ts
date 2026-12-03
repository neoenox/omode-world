import type { Env } from "../types";
import { nowIso } from "../lib/clock";
import { ulid } from "../lib/ids";

type DisplayType = "frame" | "pedestal" | "panel" | "text";

/** カテゴリごとの既定の展示形式（§9-3）。 */
export const DISPLAY_TYPE_BY_CATEGORY: Record<string, DisplayType> = {
  drawing: "frame",
  craft: "pedestal",
  nature: "panel",
  memory: "panel",
  words: "text",
};

interface FreeSlotRow {
  id: string;
  room_id: string;
}

async function findFreeSlot(
  env: Env,
  museumId: string,
  displayType: DisplayType | null,
): Promise<FreeSlotRow | null> {
  const typeFilter = displayType ? "AND s.display_type = ?" : "";
  const values: unknown[] = [museumId];
  if (displayType) values.push(displayType);

  return env.DB.prepare(
    `SELECT s.id, s.room_id
       FROM room_slots s
       JOIN rooms r ON r.id = s.room_id
       JOIN unlock_states u ON u.museum_id = r.museum_id AND u.unlock_id = r.room_type
       LEFT JOIN exhibit_placements p ON p.slot_id = s.id AND p.deleted_at IS NULL
      WHERE r.museum_id = ? AND p.id IS NULL ${typeFilter}
      ORDER BY r.display_order ASC, s.slot_key ASC
      LIMIT 1`,
  )
    .bind(...values)
    .first<FreeSlotRow>();
}

/**
 * 空きスロットを選んで配置する。展示物データは変更しない（§17-1）。
 * 空きがなければ配置せず null を返す（展示物自体は保存されている）。
 */
export async function placeExhibit(
  env: Env,
  input: { museumId: string; exhibitId: string; categoryKey: string },
): Promise<{ slotId: string; roomId: string } | null> {
  const preferred = DISPLAY_TYPE_BY_CATEGORY[input.categoryKey] ?? "frame";
  const slot = (await findFreeSlot(env, input.museumId, preferred)) ??
    (await findFreeSlot(env, input.museumId, null));

  if (!slot) return null;

  const now = nowIso();
  await env.DB.prepare(
    `INSERT INTO exhibit_placements (id, exhibit_id, room_id, slot_id, sort_order, is_manual, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, 0, ?, ?)`,
  )
    .bind(ulid(), input.exhibitId, slot.room_id, slot.id, now, now)
    .run();

  return { slotId: slot.id, roomId: slot.room_id };
}