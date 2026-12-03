import { create } from "zustand";

interface ExplorationState {
  focusedId: string | null;
  detailId: string | null;
  locked: boolean;
  setFocused: (id: string | null) => void;
  openDetail: (id: string) => void;
  closeDetail: () => void;
  setLocked: (value: boolean) => void;
}

export const useExplorationStore = create<ExplorationState>((set) => ({
  focusedId: null,
  detailId: null,
  locked: false,
  setFocused: (id) => set({ focusedId: id }),
  openDetail: (id) => set({ detailId: id }),
  closeDetail: () => set({ detailId: null }),
  setLocked: (value) => set({ locked: value }),
}));