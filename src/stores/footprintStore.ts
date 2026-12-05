import { create } from "zustand";

export interface Footprint {
  x: number;
  z: number;
  rot: number;
  side: number;
  /** 同じ場所を何度通ったか。踏み固めるほど濃くなる。 */
  strength: number;
}

interface FootprintState {
  prints: Footprint[];
  add: (print: Footprint) => void;
  clear: () => void;
}

const MAX = 90;

export const useFootprints = create<FootprintState>((set) => ({
  prints: [],
  add: (print) =>
    set((state) => {
      const index = state.prints.findIndex(
        (item) => Math.hypot(item.x - print.x, item.z - print.z) < 0.4,
      );
      if (index >= 0) {
        const next = [...state.prints];
        next[index] = {
          ...next[index],
          strength: Math.min(next[index].strength + 0.5, 3),
        };
        return { prints: next };
      }
      const entry = { ...print, strength: 0.8 };
      return {
        prints:
          state.prints.length >= MAX ? [...state.prints.slice(1), entry] : [...state.prints, entry],
      };
    }),
  clear: () => set({ prints: [] }),
}));