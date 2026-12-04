import { Suspense, useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { MuseumScene } from "@shared/types/api";
import { MUSEUM_LAYOUT, buildColliders } from "./museumLayout";
import { RoomShell } from "./rooms/RoomShell";
import { PlayerControls, type Interactable } from "./controls/PlayerControls";

export type ViewMode = "walk" | "orbit";

interface MuseumCanvasProps {
  scene: MuseumScene;
  mode: ViewMode;
  focusedId: string | null;
  onSelect?: (id: string) => void;
  shadows: boolean;
  maxDpr: number;
  fallback?: boolean;
  onLockFailed?: () => void;
}

function SceneProbe() {
  const { camera, scene: threeScene } = useThree();

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const target = window as unknown as Record<string, unknown>;
    target.__sceneProbe = () => {
      const frames: Array<{ name: string; pos: number[] }> = [];
      threeScene.traverse((object) => {
        if (object.name.startsWith("exhibit-")) {
          const world = new THREE.Vector3();
          object.getWorldPosition(world);
          frames.push({ name: object.name, pos: [world.x, world.y, world.z].map((n) => Math.round(n * 100) / 100) });
        }
      });
      return {
        camera: camera.position.toArray(),
        rotation: [camera.rotation.x, camera.rotation.y, camera.rotation.z],
        frames,
        project: (x: number, y: number, z: number) => {
          const vector = new THREE.Vector3(x, y, z).project(camera);
          return [((vector.x + 1) / 2) * window.innerWidth, ((1 - vector.y) / 2) * window.innerHeight];
        },
      };
    };
    return () => {
      delete target.__sceneProbe;
    };
  }, [camera, threeScene]);

  return null;
}

export function MuseumCanvas({
  scene,
  mode,
  focusedId,
  onSelect,
  shadows,
  maxDpr,
  fallback = false,
  onLockFailed,
}: MuseumCanvasProps) {
  const colliders = useMemo(() => buildColliders(), []);

  const rooms = useMemo(
    () => scene.rooms.filter((room) => MUSEUM_LAYOUT[room.roomType]),
    [scene.rooms],
  );

  const interactables = useMemo<Interactable[]>(() => {
    const items = new Map<string, Interactable>();

    for (const room of rooms) {
      const layout = MUSEUM_LAYOUT[room.roomType];
      if (!layout) continue;

      for (const slot of room.slots) {
        if (!slot.exhibit || items.has(slot.exhibit.id)) continue;
        // 額縁の少し手前を注視点にする（壁際で LOS 判定が壁に当たるのを避ける）
        items.set(slot.exhibit.id, {
          id: slot.exhibit.id,
          title: slot.exhibit.title,
          x: layout.center[0] + slot.x + Math.sin(slot.rotY) * 0.55,
          z: layout.center[1] + slot.z + Math.cos(slot.rotY) * 0.55,
        });
      }
    }

    return [...items.values()];
  }, [rooms]);

  return (
    <Canvas
      shadows={shadows}
      dpr={[1, maxDpr]}
      camera={{
        fov: 70,
        near: 0.05,
        far: 90,
        position: mode === "walk" ? [0, 1.65, 2.6] : [4.6, 3.1, -5.2],
      }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onCreated={({ scene: threeScene }) => {
        threeScene.background = new THREE.Color("#151210");
        threeScene.fog = new THREE.Fog("#151210", 16, 46);
      }}
    >
      <SceneProbe />
      <ambientLight intensity={0.45} />
      <hemisphereLight args={["#fff2dd", "#3a2c22", 0.6]} />

      <Suspense fallback={null}>
        {rooms.map((room) => {
          const layout = MUSEUM_LAYOUT[room.roomType];
          if (!layout) return null;
          return (
            <RoomShell
              key={room.id}
              room={room}
              layout={layout}
              focusedId={focusedId}
              onSelect={onSelect}
            />
          );
        })}
      </Suspense>

      {mode === "walk" ? (
        <PlayerControls
          colliders={colliders}
          interactables={interactables}
          fallback={fallback}
          onLockFailed={onLockFailed}
        />
      ) : (
        <OrbitControls
          target={[-0.5, 1.4, -11.5]}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.55}
          zoomSpeed={0.7}
          minDistance={1.2}
          maxDistance={9}
          maxPolarAngle={Math.PI * 0.62}
          minPolarAngle={Math.PI * 0.18}
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
        />
      )}
    </Canvas>
  );
}