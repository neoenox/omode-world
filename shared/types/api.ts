export type Visibility = "private" | "family";
export type ViewMode = "auto" | "fps" | "gallery";
export type MediaType = "image" | "audio";

export interface User {
  id: string;
  email: string;
  displayName: string | null;
  locale: string;
}

export interface Museum {
  id: string;
  name: string;
  themeId: string;
  visibility: Visibility;
  timezone: string;
  defaultViewMode: ViewMode;
  storeOriginals: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExhibitSummary {
  id: string;
  title: string;
  categoryKey: string;
  categoryName: string;
  eventDate: string;
  ageLabel: string | null;
  thumbUrl: string | null;
  childId: string | null;
}

export interface MuseumSummary extends Museum {
  exhibitCount: number;
  roomCount: number;
  unlockedRoomCount: number;
  recentExhibits: ExhibitSummary[];
}

export interface Child {
  id: string;
  displayName: string;
  birthDate: string;
  sortOrder: number;
}

export interface Category {
  id: string;
  key: string;
  name: string;
  groupKey: string;
  displayOrder: number;
}

export interface Room {
  id: string;
  roomType: string;
  name: string;
  isPremium: boolean;
  floorId: string;
  displayOrder: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface UnlockStatus {
  id: string;
  roomType: string;
  label: string;
  unlocked: boolean;
  unlockedAt: string | null;
  current: number;
  target: number | null;
}

export interface AuthMeResponse {
  user: User | null;
  museum: MuseumSummary | null;
}
export type {
  DisplayType,
  ExhibitDetail,
  MuseumScene,
  SceneExhibit,
  SceneRoom,
  SceneSlot,
} from "./scene";
