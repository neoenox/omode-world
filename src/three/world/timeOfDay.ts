export type TimeOfDay = "morning" | "evening" | "night";

export interface TimePreset {
  label: string;
  sky: {
    top: string;
    mid: string;
    horizon: string;
    sun: string;
    sunDirection: [number, number, number];
    night: number;
  };
  light: { color: string; intensity: number; position: [number, number, number] };
  hemisphere: { sky: string; ground: string; intensity: number };
  ambient: number;
  fog: string;
  background: string;
  exposure: number;
}

export const TIME_PRESETS: Record<TimeOfDay, TimePreset> = {
  morning: {
    label: "朝",
    sky: {
      top: "#5d9ed6",
      mid: "#a8cde8",
      horizon: "#f4e8d2",
      sun: "#fff4d9",
      sunDirection: [10, 16, 8],
      night: 0,
    },
    light: { color: "#fff4e2", intensity: 2.5, position: [10, 16, 8] },
    hemisphere: { sky: "#dcefff", ground: "#7f905f", intensity: 1.05 },
    ambient: 0.28,
    fog: "#e6eef0",
    background: "#b9d8ea",
    exposure: 1.16,
  },
  evening: {
    label: "夕",
    sky: {
      top: "#3d78b8",
      mid: "#8fbfe4",
      horizon: "#ffe3bd",
      sun: "#ffd9a6",
      sunDirection: [12, 9, 7],
      night: 0,
    },
    light: { color: "#ffe2b5", intensity: 2.4, position: [12, 15, 7] },
    hemisphere: { sky: "#dbeaff", ground: "#7f8f5f", intensity: 1.0 },
    ambient: 0.2,
    fog: "#f1e3cb",
    background: "#a9cbe6",
    exposure: 1.18,
  },
  night: {
    label: "夜",
    sky: {
      top: "#05080f",
      mid: "#0c1524",
      horizon: "#1d2c42",
      sun: "#cfe0ff",
      sunDirection: [-9, 13, 7],
      night: 1,
    },
    light: { color: "#a9c0ea", intensity: 0.75, position: [-9, 13, 7] },
    hemisphere: { sky: "#22334f", ground: "#141a13", intensity: 0.55 },
    ambient: 0.22,
    fog: "#0d1622",
    background: "#080e18",
    exposure: 1.45,
  },
};