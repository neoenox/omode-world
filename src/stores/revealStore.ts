import { create } from "zustand";

interface RevealState {
  /** 出現演出を再生する物体 */
  spawnId: string | null;
  /** 成長を開始した時刻（three clock の経過秒）。null の間は物体を隠す */
  growStart: number | null;
  begin: (id: string) => void;
  startGrow: (elapsed: number) => void;
  clear: () => void;
}

export const useRevealStore = create<RevealState>((set) => ({
  spawnId: null,
  growStart: null,
  begin: (id) => set({ spawnId: id, growStart: null }),
  startGrow: (elapsed) =>
    set((state) => (state.growStart === null ? { growStart: elapsed } : state)),
  clear: () => set({ spawnId: null, growStart: null }),
}));

// 開発時の検証用（本番ビルドには含まれない）
if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__revealDebug = useRevealStore;
}
