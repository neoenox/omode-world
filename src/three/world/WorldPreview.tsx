import { Suspense, useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import type { WorldSummary } from "@shared/types/world";
import { WorldScene } from "./WorldScene";
import { setTextureQuality } from "./textures";
import type { QualityTier } from "../deviceProfile";
import type { TimeOfDay, Weather } from "./timeOfDay";

function PreviewInvalidator() {
  const { invalidate } = useThree();
  useEffect(() => {
    const first = window.setTimeout(() => invalidate(), 250);
    const second = window.setTimeout(() => invalidate(), 1200);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [invalidate]);
  return null;
}

export function WorldPreview({
  world,
  tier = "B",
  time = "evening",
  weather = "sunny",
  rainIntensity = 0.6,
}: {
  world: WorldSummary;
  tier?: QualityTier;
  time?: TimeOfDay;
  weather?: Weather;
  rainIntensity?: number;
}) {
  useMemo(() => {
    setTextureQuality(tier === "C" ? 128 : tier === "B" ? 192 : 256);
  }, [tier]);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.3]}
      camera={{ position: [10.5, 6.2, 13], fov: 45, near: 0.1, far: 400 }}
      gl={{ antialias: true }}
      onCreated={({ scene, camera, invalidate }) => {
        scene.background = null;
        camera.lookAt(0, 2.6, -1.6);
        invalidate();
      }}
    >
      <PreviewInvalidator />
      <Suspense fallback={null}>
        <WorldScene
      world={world}
      tier={tier}
      time={time}
      weather={weather}
      rainIntensity={rainIntensity}
    />
      </Suspense>
    </Canvas>
  );
}