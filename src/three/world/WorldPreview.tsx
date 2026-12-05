import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { WorldSummary } from "@shared/types/world";
import { WorldScene } from "./WorldScene";
import { setTextureQuality } from "./textures";
import type { QualityTier } from "../deviceProfile";
import type { TimeOfDay, Weather } from "./timeOfDay";
import { useRevealStore } from "@/stores/revealStore";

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

/** プレビューではカメラ誘導がないので、最初のフレームで成長を始める */
function GrowStarter({ id }: { id: string }) {
  useFrame(({ clock }) => {
    const store = useRevealStore.getState();
    if (store.spawnId === id && store.growStart === null) {
      store.startGrow(clock.elapsedTime);
    }
  });
  return null;
}

export function WorldPreview({
  world,
  tier = "B",
  time = "evening",
  weather = "sunny",
  rainIntensity = 0.6,
  growingObjectId = null,
}: {
  world: WorldSummary;
  tier?: QualityTier;
  time?: TimeOfDay;
  weather?: Weather;
  rainIntensity?: number;
  growingObjectId?: string | null;
}) {
  useMemo(() => {
    setTextureQuality(tier === "C" ? 128 : tier === "B" ? 192 : 256);
  }, [tier]);

  const [animating, setAnimating] = useState(growingObjectId !== null);

  useEffect(() => {
    if (!growingObjectId) {
      // 通知を閉じるなどで対象が消えたら通常描画（demand）に戻す
      setAnimating(false);
      return;
    }
    setAnimating(true);
    const store = useRevealStore.getState();
    store.begin(growingObjectId);
    // 演出が終わったら通常描画に戻して描画ループを止める
    const timer = window.setTimeout(() => {
      const current = useRevealStore.getState();
      if (current.spawnId === growingObjectId) current.clear();
      setAnimating(false);
    }, 4600);
    return () => {
      window.clearTimeout(timer);
      const current = useRevealStore.getState();
      if (current.spawnId === growingObjectId) current.clear();
    };
  }, [growingObjectId]);

  return (
    <Canvas
      frameloop={animating ? "always" : "demand"}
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
      {growingObjectId && animating ? <GrowStarter id={growingObjectId} /> : null}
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
