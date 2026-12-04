import { Suspense, useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import type { WorldSummary } from "@shared/types/world";
import { WorldScene } from "./WorldScene";
import { setTextureQuality } from "./textures";
import type { QualityTier } from "../deviceProfile";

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

export function WorldPreview({ world, tier = "B" }: { world: WorldSummary; tier?: QualityTier }) {
  useMemo(() => {
    setTextureQuality(tier === "C" ? 128 : tier === "B" ? 192 : 256);
  }, [tier]);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.3]}
      camera={{ position: [12.5, 7.5, 15.5], fov: 42, near: 0.1, far: 120 }}
      gl={{ antialias: true }}
      onCreated={({ scene, camera, invalidate }) => {
        scene.background = null;
        camera.lookAt(0, 2.2, -2.5);
        invalidate();
      }}
    >
      <PreviewInvalidator />
      <Suspense fallback={null}>
        <WorldScene world={world} />
      </Suspense>
    </Canvas>
  );
}