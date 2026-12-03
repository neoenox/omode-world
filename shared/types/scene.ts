export interface SceneExhibit {
  id: string;
  title: string;
  categoryKey: string;
  categoryName: string;
  eventDate: string;
  ageLabel: string | null;
  thumbUrl: string | null;
}

export type DisplayType = "frame" | "pedestal" | "panel" | "text";

export interface SceneSlot {
  id: string;
  slotKey: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  displayType: DisplayType;
  exhibit: SceneExhibit | null;
}

export interface SceneRoom {
  id: string;
  roomType: string;
  name: string;
  slots: SceneSlot[];
}

export interface MuseumScene {
  rooms: SceneRoom[];
}

export interface ExhibitDetail extends SceneExhibit {
  childId: string | null;
  audioUrl: string | null;
  sourceUrl: string | null;
  videoUrl: string | null;
  videoMode: "none" | "cloud" | "local";
  description: string | null;
  childComment: string | null;
  parentComment: string | null;
  version: number;
}