import { Suspense, useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { WorldSummary } from "@shared/types/world";
import { WorldScene } from "./WorldScene";
import { buildWorldColliders } from "./worldLayout";
import { PlayerControls, type Interactable } from "../controls/PlayerControls";

export type WorldMode = "walk" | "orbit";

interface WorldCanvasProps {
  world: WorldSummary;
  mode: WorldMode;
  focusedId: string | null;
  onSelect?: (memoryId: string) => void;
  shadows?: boolean;
  maxDpr?: number;
}

function WorldProbe() {
  const { camera } = useThree();

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const target = window as unknown as Record<string, unknown>;
    target.__worldProbe = (x: number, y: number, z: number) => {
      const vector = new THREE.Vector3(x, y, z).project(camera);
      return [((vector.x + 1) / 2) * window.innerWidth, ((1 - vector.y) / 2) * window.innerHeight];
    };
    return () => {
      delete target.__worldProbe;
    };
  }, [camera]);

  return null;
}

export function WorldCanvas({
  world,
  mode,
  focusedId,
  onSelect,
  shadows = false,
  maxDpr = 1.5,
}: WorldCanvasProps) {
  const colliders = useMemo(() => buildWorldColliders(), []);

  const interactables = useMemo<Interactable[]>(
    () =>
      world.objects
        .filter((object) => object.memory)
        .map((object) => ({
          id: object.memory!.id,
          title: object.memory!.title,
          x: object.x + Math.sin(object.rotY) * 0.7,
          z: object.z + Math.cos(object.rotY) * 0.7,
        })),
    [world.objects],
  );

  return (
    <Canvas
      shadows={shadows}
      dpr={[1, maxDpr]}
      camera={{
        fov: 62,
        near: 0.1,
        far: 160,
        position: mode === "walk" ? [0, 1.65, 11] : [13, 8, 15],
      }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.18 }}
      onCreated={({ scene }) => {
        scene.background = new THREE.Color("#bcd6e6");
        scene.fog = new THREE.Fog("#cfe3f0", 34, 78);
      }}
    >
      <WorldProbe />
      <Suspense fallback={null}>
        <WorldScene world={world} focusedId={focusedId} onSelect={onSelect} />
      </Suspense>

      {mode === "walk" ? (
        <PlayerControls colliders={colliders} interactables={interactables} spawn={[0, 11]} />
      ) : (
        <OrbitControls
          target={[0, 1.6, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.5}
          zoomSpeed={0.7}
          minDistance={9}
          maxDistance={34}
          maxPolarAngle={Math.PI * 0.48}
          minPolarAngle={Math.PI * 0.16}
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
        />
      )}
    </Canvas>
  );
}