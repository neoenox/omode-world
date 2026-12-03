import type { Child, Category, ExhibitSummary, Room } from "@shared/types/api";
import { formatAgeFromDates } from "@shared/domain/age";
import type { ChildRow } from "../repositories/childRepo";
import type { CategoryRow } from "../repositories/categoryRepo";
import type { ExhibitRow } from "../repositories/exhibitRepo";
import type { RoomRow } from "../repositories/roomRepo";

export function toChild(row: ChildRow): Child {
  return {
    id: row.id,
    displayName: row.display_name,
    birthDate: row.birth_date,
    sortOrder: row.sort_order,
  };
}

export function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    key: row.category_key,
    name: row.name,
    groupKey: row.group_key,
    displayOrder: row.display_order,
  };
}

export function toExhibitSummary(row: ExhibitRow): ExhibitSummary {
  const ageLabel =
    row.birth_date !== null ? formatAgeFromDates(row.birth_date, row.event_date) : null;

  return {
    id: row.id,
    title: row.title,
    categoryKey: row.category_key,
    categoryName: row.category_name,
    eventDate: row.event_date,
    ageLabel,
    thumbUrl: row.thumb_id ? `/api/media/${row.thumb_id}/content` : null,
    childId: row.child_id,
  };
}

export function toRoom(row: RoomRow): Room {
  return {
    id: row.id,
    roomType: row.room_type,
    name: row.name,
    isPremium: row.is_premium === 1,
    floorId: row.floor_id,
    displayOrder: row.display_order,
    unlocked: row.unlocked_at !== null,
    unlockedAt: row.unlocked_at,
  };
}