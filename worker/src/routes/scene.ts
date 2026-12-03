import type { Router } from "../lib/router";
import { json, requireMuseum } from "../lib/http";
import { formatAgeFromDates } from "@shared/domain/age";
import type { DisplayType, MuseumScene, SceneRoom, SceneSlot } from "@shared/types/api";

interface SceneRow {
  room_id: string;
  room_type: string;
  room_name: string;
  slot_id: string;
  slot_key: string;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  rot_y: number;
  display_type: DisplayType;
  exhibit_id: string | null;
  title: string | null;
  event_date: string | null;
  category_key: string | null;
  category_name: string | null;
  birth_date: string | null;
  thumb_id: string | null;
}

export function registerSceneRoutes(router: Router): void {
  router.get("/api/museum/scene", async (ctx) => {
    const { museumId } = requireMuseum(ctx);

    const result = await ctx.env.DB.prepare(
      `SELECT r.id AS room_id, r.room_type, r.name AS room_name,
              s.id AS slot_id, s.slot_key, s.pos_x, s.pos_y, s.pos_z, s.rot_y, s.display_type,
              e.id AS exhibit_id, e.title, e.event_date,
              c.category_key, c.name AS category_name, ch.birth_date,
              (SELECT m.id FROM media_assets m
                WHERE m.exhibit_id = e.id AND m.deleted_at IS NULL AND m.status = 'ready' AND m.media_type = 'image'
                ORDER BY CASE m.role WHEN 'hero' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, m.sort_order
                LIMIT 1) AS thumb_id
         FROM rooms r
         JOIN unlock_states u ON u.museum_id = r.museum_id AND u.unlock_id = r.room_type
         JOIN room_slots s ON s.room_id = r.id
         LEFT JOIN exhibit_placements p ON p.slot_id = s.id AND p.deleted_at IS NULL
         LEFT JOIN exhibits e ON e.id = p.exhibit_id AND e.deleted_at IS NULL
         LEFT JOIN categories c ON c.id = e.category_id
         LEFT JOIN children ch ON ch.id = e.child_id
        WHERE r.museum_id = ?
        ORDER BY r.display_order ASC, s.slot_key ASC`,
    )
      .bind(museumId)
      .all<SceneRow>();

    const rooms = new Map<string, SceneRoom>();

    for (const row of result.results) {
      let room = rooms.get(row.room_id);
      if (!room) {
        room = { id: row.room_id, roomType: row.room_type, name: row.room_name, slots: [] };
        rooms.set(row.room_id, room);
      }

      const slot: SceneSlot = {
        id: row.slot_id,
        slotKey: row.slot_key,
        x: row.pos_x,
        y: row.pos_y,
        z: row.pos_z,
        rotY: row.rot_y,
        displayType: row.display_type,
        exhibit:
          row.exhibit_id && row.title
            ? {
                id: row.exhibit_id,
                title: row.title,
                categoryKey: row.category_key ?? "",
                categoryName: row.category_name ?? "",
                eventDate: row.event_date ?? "",
                ageLabel:
                  row.birth_date && row.event_date
                    ? formatAgeFromDates(row.birth_date, row.event_date)
                    : null,
                thumbUrl: row.thumb_id ? `/api/media/${row.thumb_id}/content` : null,
              }
            : null,
      };

      room.slots.push(slot);
    }

    const scene: MuseumScene = { rooms: [...rooms.values()] };
    return json(scene);
  });
}