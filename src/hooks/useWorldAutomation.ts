import { useEffect } from "react";
import { useWorldPrefs } from "@/stores/worldPrefs";
import type { TimeOfDay, Weather } from "@/three/world/timeOfDay";

function timeForHour(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "evening";
  return "night";
}

const WEATHER_CYCLE: Weather[] = ["sunny", "rain", "sunny", "snow", "sunny", "rain"];

/** 設定に応じて、時間帯を端末時刻に、天気を一定間隔で自動変更する。 */
export function useWorldAutomation() {
  const autoTime = useWorldPrefs((state) => state.autoTime);
  const autoWeather = useWorldPrefs((state) => state.autoWeather);
  const setTime = useWorldPrefs((state) => state.setTime);
  const setWeather = useWorldPrefs((state) => state.setWeather);
  const setRainIntensity = useWorldPrefs((state) => state.setRainIntensity);

  useEffect(() => {
    if (!autoTime) return;
    const apply = () => setTime(timeForHour(new Date().getHours()));
    apply();
    const timer = window.setInterval(apply, 10 * 60_000);
    return () => window.clearInterval(timer);
  }, [autoTime, setTime]);

  useEffect(() => {
    if (!autoWeather) return;
    let step = 0;
    const apply = () => {
      step += 1;
      const next = WEATHER_CYCLE[step % WEATHER_CYCLE.length];
      setWeather(next);
      setRainIntensity(next === "rain" ? 0.45 + Math.random() * 0.5 : 0.6);
    };
    const timer = window.setInterval(apply, 2 * 60_000);
    return () => window.clearInterval(timer);
  }, [autoWeather, setWeather, setRainIntensity]);
}