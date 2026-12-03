export interface WorldArea {
  key: string;
  name: string;
  description: string;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface WorldObjectMemory {
  id: string;
  title: string;
  categoryKey: string;
  categoryName: string;
  eventDate: string;
  thumbUrl: string | null;
}

export interface WorldObject {
  id: string;
  objectType: string;
  areaKey: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  memory: WorldObjectMemory | null;
}

export interface WorldNextUnlock {
  areaKey: string;
  name: string;
  current: number;
  target: number;
}

export interface WorldSummary {
  id: string;
  name: string;
  createdAt: string;
  areas: WorldArea[];
  objects: WorldObject[];
  metrics: {
    total: number;
    art_count: number;
    nature_count: number;
    memory_count: number;
    words_count: number;
  };
  nextUnlock: WorldNextUnlock | null;
  recentMemories: WorldObjectMemory[];
}