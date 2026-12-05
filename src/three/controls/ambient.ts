import { useEffect, useMemo } from "react";
import type { TimeOfDay, Weather } from "@/three/world/timeOfDay";

export interface AmbientAudio {
  ensure(): void;
  setEnabled(value: boolean): void;
  setScene(areaKey: string, time: TimeOfDay): void;
  setWeather(weather: Weather): void;
  setRainIntensity(value: number): void;
  dispose(): void;
}

/** 環境音。風・鳥・虫・水をすべて WebAudio で合成する。 */
export function createAmbient(): AmbientAudio {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let windGain: GainNode | null = null;
  let waterGain: GainNode | null = null;
  let rainGain: GainNode | null = null;
  let birdTimer: number | null = null;
  let enabled = true;
  let scene = { areaKey: "home", time: "evening" as TimeOfDay };
  let weather: Weather = "sunny";
  let rainIntensity = 0.6;

  function buildNoise(ctx: AudioContext) {
    const length = Math.floor(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < length; index += 1) {
      // 少し赤みのあるノイズ（風に近づける）
      last = last * 0.94 + (Math.random() * 2 - 1) * 0.06;
      data[index] = last * 6;
    }
    return buffer;
  }

  function loopNoise(ctx: AudioContext, buffer: AudioBuffer) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.start();
    return source;
  }

  function ensure() {
    if (context) {
      if (context.state === "suspended") void context.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
    noise = buildNoise(context);

    // 風
    const windSource = loopNoise(context, noise);
    const windFilter = context.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 520;
    windFilter.Q.value = 0.5;
    windGain = context.createGain();
    windGain.gain.value = 0.035;
    windSource.connect(windFilter).connect(windGain).connect(master);

    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.014;
    lfo.connect(lfoGain).connect(windGain.gain);
    lfo.start();

    // 水（島の滝）
    const waterSource = loopNoise(context, noise);
    const waterFilter = context.createBiquadFilter();
    waterFilter.type = "bandpass";
    waterFilter.frequency.value = 950;
    waterFilter.Q.value = 0.6;
    waterGain = context.createGain();
    waterGain.gain.value = 0;
    waterSource.connect(waterFilter).connect(waterGain).connect(master);

    // 雨
    const rainSource = loopNoise(context, noise);
    const rainFilter = context.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1700;
    rainFilter.Q.value = 0.4;
    rainGain = context.createGain();
    rainGain.gain.value = 0;
    rainSource.connect(rainFilter).connect(rainGain).connect(master);

    applyScene(0.4);
    scheduleBirds();
  }

  function applyScene(fade = 1.2) {
    if (!context || !waterGain) return;
    const target = scene.areaKey === "discovery_isle" ? 0.05 : scene.areaKey === "memory_forest" ? 0.012 : 0;
    waterGain.gain.setTargetAtTime(target, context.currentTime, fade);
    if (rainGain) {
      rainGain.gain.setTargetAtTime(
        weather === "rain" ? 0.02 + rainIntensity * 0.09 : 0,
        context.currentTime,
        fade,
      );
    }
  }

  function chirp() {
    if (!context || !master || !enabled) return;
    const ctx = context;
    const start = ctx.currentTime + 0.02;
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let index = 0; index < notes; index += 1) {
      const at = start + index * 0.11;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      const base = 2100 + Math.random() * 900;
      osc.frequency.setValueAtTime(base, at);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, at + 0.05);
      osc.frequency.exponentialRampToValueAtTime(base * 1.1, at + 0.09);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.018, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0004, at + 0.1);

      osc.connect(gain).connect(master);
      osc.start(at);
      osc.stop(at + 0.12);
    }
  }

  function cricket() {
    if (!context || !master || !enabled) return;
    const ctx = context;
    const start = ctx.currentTime + 0.02;
    for (let index = 0; index < 3; index += 1) {
      const at = start + index * 0.09;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = 4200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.008, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0003, at + 0.05);
      osc.connect(gain).connect(master);
      osc.start(at);
      osc.stop(at + 0.06);
    }
  }

  function scheduleBirds() {
    if (birdTimer !== null) window.clearInterval(birdTimer);
    birdTimer = window.setInterval(() => {
      if (!enabled) return;
      if (weather === "rain") return;
      if (scene.time === "night") {
        if (Math.random() < 0.7) cricket();
        return;
      }
      if (Math.random() < 0.45) chirp();
    }, 3200);
  }

  return {
    ensure,
    setEnabled(value: boolean) {
      enabled = value;
      if (context && master) {
        master.gain.setTargetAtTime(value ? 0.5 : 0, context.currentTime, 0.15);
      }
    },
    setScene(areaKey: string, time: TimeOfDay) {
      const changed = scene.areaKey !== areaKey || scene.time !== time;
      scene = { areaKey, time };
      if (changed) applyScene();
    },
    setWeather(value: Weather) {
      if (weather === value) return;
      weather = value;
      applyScene();
    },
    setRainIntensity(value: number) {
      rainIntensity = value;
      applyScene(0.5);
    },
    dispose() {
      if (birdTimer !== null) window.clearInterval(birdTimer);
      birdTimer = null;
      void context?.close();
      context = null;
      master = null;
      windGain = null;
      waterGain = null;
      rainGain = null;
    },
  };
}

/** 世界画面の環境音。最初の操作で鳴り始める。 */
export function useWorldAmbient({
  enabled,
  areaKey,
  time,
  weather,
  rainIntensity,
}: {
  enabled: boolean;
  areaKey: string;
  time: TimeOfDay;
  weather: Weather;
  rainIntensity: number;
}) {
  const audio = useMemo(() => createAmbient(), []);

  useEffect(() => {
    audio.setEnabled(enabled);
  }, [audio, enabled]);

  useEffect(() => {
    audio.setScene(areaKey, time);
  }, [audio, areaKey, time]);

  useEffect(() => {
    audio.setWeather(weather);
  }, [audio, weather]);

  useEffect(() => {
    audio.setRainIntensity(rainIntensity);
  }, [audio, rainIntensity]);

  useEffect(() => {
    const start = () => audio.ensure();
    window.addEventListener("pointerdown", start, { once: true });
    window.addEventListener("keydown", start, { once: true });
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
  }, [audio]);

  useEffect(() => () => audio.dispose(), [audio]);
}