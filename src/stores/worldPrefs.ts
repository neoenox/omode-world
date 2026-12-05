import { create } from "zustand";
import type { TimeOfDay, Weather } from "@/three/world/timeOfDay";

interface WorldPrefs {
  time: TimeOfDay;
  weather: Weather;
  sound: boolean;
  footsteps: boolean;
  ambient: boolean;
  rainIntensity: number;
  autoTime: boolean;
  autoWeather: boolean;
  setTime: (value: TimeOfDay) => void;
  setWeather: (value: Weather) => void;
  setSound: (value: boolean) => void;
  setFootsteps: (value: boolean) => void;
  setAmbient: (value: boolean) => void;
  setRainIntensity: (value: number) => void;
  setAutoTime: (value: boolean) => void;
  setAutoWeather: (value: boolean) => void;
}

const KEY = "omode:prefs";

interface Prefs {
  time: TimeOfDay;
  weather: Weather;
  sound: boolean;
  footsteps: boolean;
  ambient: boolean;
  rainIntensity: number;
  autoTime: boolean;
  autoWeather: boolean;
}

function load(): Prefs {
  const fallback: Prefs = {
    time: "evening",
    weather: "sunny",
    sound: true,
    footsteps: true,
    ambient: true,
    rainIntensity: 0.6,
    autoTime: false,
    autoWeather: false,
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Prefs> & { time?: string; weather?: string };
      return {
        time:
          parsed.time === "morning" || parsed.time === "night" || parsed.time === "evening"
            ? parsed.time
            : "evening",
        weather:
          parsed.weather === "rain" || parsed.weather === "snow" ? parsed.weather : "sunny",
        sound: parsed.sound !== false,
        footsteps: parsed.footsteps !== false,
        ambient: parsed.ambient !== false,
        rainIntensity:
          typeof parsed.rainIntensity === "number"
            ? Math.min(1, Math.max(0.15, parsed.rainIntensity))
            : 0.6,
        autoTime: parsed.autoTime === true,
        autoWeather: parsed.autoWeather === true,
      };
    }
  } catch {
    // 壊れた値は既定に戻す
  }
  return fallback;
}

function persist(value: Prefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // 保存できなくても動作は続ける
  }
}

const initial = load();

export const useWorldPrefs = create<WorldPrefs>((set, get) => {
  const save = (patch: Partial<Prefs>) => {
    const current = get();
    persist({
      time: current.time,
      weather: current.weather,
      sound: current.sound,
      footsteps: current.footsteps,
      ambient: current.ambient,
      rainIntensity: current.rainIntensity,
      autoTime: current.autoTime,
      autoWeather: current.autoWeather,
      ...patch,
    });
  };

  return {
    time: initial.time,
    weather: initial.weather,
    sound: initial.sound,
    footsteps: initial.footsteps,
    ambient: initial.ambient,
    rainIntensity: initial.rainIntensity,
    autoTime: initial.autoTime,
    autoWeather: initial.autoWeather,
    setTime: (value) => {
      set({ time: value });
      save({ time: value });
    },
    setWeather: (value) => {
      set({ weather: value });
      save({ weather: value });
    },
    setSound: (value) => {
      set({ sound: value });
      save({ sound: value });
    },
    setFootsteps: (value) => {
      set({ footsteps: value });
      save({ footsteps: value });
    },
    setAmbient: (value) => {
      set({ ambient: value });
      save({ ambient: value });
    },
    setRainIntensity: (value) => {
      const clamped = Math.min(1, Math.max(0.15, value));
      set({ rainIntensity: clamped });
      save({ rainIntensity: clamped });
    },
    setAutoTime: (value) => {
      set({ autoTime: value });
      save({ autoTime: value });
    },
    setAutoWeather: (value) => {
      set({ autoWeather: value });
      save({ autoWeather: value });
    },
  };
});