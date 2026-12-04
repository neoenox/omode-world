import { create } from "zustand";

export interface Footprint {
  x: number;
  z: number;
  rot: number;
  side: number;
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
    set((state) => ({
      prints: state.prints.length >= MAX ? [...state.prints.slice(1), print] : [...state.prints, print],
    })),
  clear: () => set({ prints: [] }),
}));