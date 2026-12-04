import { create } from "zustand";
import type { TimeOfDay } from "@/three/world/timeOfDay";

interface WorldPrefs {
  time: TimeOfDay;
  sound: boolean;
  setTime: (value: TimeOfDay) => void;
  setSound: (value: boolean) => void;
}

const KEY = "omode:prefs";

function load(): { time: TimeOfDay; sound: boolean } {
  if (typeof window === "undefined") return { time: "evening", sound: true };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { time?: string; sound?: boolean };
      return {
        time:
          parsed.time === "morning" || parsed.time === "night" || parsed.time === "evening"
            ? parsed.time
            : "evening",
        sound: parsed.sound !== false,
      };
    }
  } catch {
    // 壊れた値は既定に戻す
  }
  return { time: "evening", sound: true };
}

function persist(value: { time: TimeOfDay; sound: boolean }) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // 保存できなくても動作は続ける
  }
}

const initial = load();

export const useWorldPrefs = create<WorldPrefs>((set, get) => ({
  time: initial.time,
  sound: initial.sound,
  setTime: (value) => {
    set({ time: value });
    persist({ time: value, sound: get().sound });
  },
  setSound: (value) => {
    set({ sound: value });
    persist({ time: get().time, sound: value });
  },
}));