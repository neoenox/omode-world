import type { Env } from "../types";
import type { MuseumSummary } from "@shared/types/api";
import { countExhibits, countRooms, findMuseumByOwner } from "../repositories/museumRepo";
import { listExhibits } from "../repositories/exhibitRepo";
import { toExhibitSummary } from "./mappers";

export async function buildMuseumSummary(env: Env, userId: string): Promise<MuseumSummary | null> {
  const row = await findMuseumByOwner(env, userId);
  if (!row) return null;

  const [exhibitCount, rooms, recent] = await Promise.all([
    countExhibits(env, row.id),
    countRooms(env, row.id),
    listExhibits(env, row.id, { limit: 6 }),
  ]);

  return {
    id: row.id,
    name: row.name,
    themeId: row.theme_id,
    visibility: row.visibility === "private" ? "private" : "family",
    timezone: row.timezone,
    defaultViewMode:
      row.default_view_mode === "fps" || row.default_view_mode === "gallery"
        ? row.default_view_mode
        : "auto",
    storeOriginals: row.store_originals === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    exhibitCount,
    roomCount: rooms.total,
    unlockedRoomCount: rooms.unlocked,
    recentExhibits: recent.map(toExhibitSummary),
  };
}