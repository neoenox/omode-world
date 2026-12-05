import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import type { WorldSummary } from "@shared/types/world";
import { WorldScene } from "./WorldScene";
import { InteriorScene } from "./InteriorScene";
import { RevealSequence } from "./RevealSequence";
import { buildRevealTarget, type RevealTarget } from "./reveal";
import { AREA_LAYOUT, buildAreaColliders } from "./worldLayout";
import { setTextureQuality } from "./textures";
import type { QualityTier } from "../deviceProfile";
import { PlayerControls, type Interactable } from "../controls/PlayerControls";
import { useRevealStore } from "@/stores/revealStore";
import { TIME_PRESETS, WEATHER_PRESETS, type TimeOfDay, type Weather } from "./timeOfDay";

export type WorldMode = "walk" | "orbit";

interface WorldCanvasProps {
  world: WorldSummary;
  areaKey: string;
  mode: WorldMode;
  tier?: QualityTier;
  focusedId: string | null;
  onSelect?: (memoryId: string) => void;
  shadows?: boolean;
  maxDpr?: number;
  fallback?: boolean;
  onLockFailed?: () => void;
  sound?: boolean;
  time?: TimeOfDay;
  weather?: Weather;
  rainIntensity?: number;
  /** 登録直後の出現演出を再生する物体の id */
  revealObjectId?: string | null;
}

/** 時間帯に応じて背景・霧・露出を切り替える。 */
function TimeEnvironment({
  time,
  weather,
  interior,
}: {
  time: TimeOfDay;
  weather: Weather;
  interior: boolean;
}) {
  const { scene, gl } = useThree();

  useEffect(() => {
    const preset = TIME_PRESETS[time];
    const sky = WEATHER_PRESETS[weather];
    const nighttime = time === "night" && sky.fogTint !== null;

    const fogColor = new THREE.Color(sky.fogTint ?? preset.fog);
    const backgroundColor = new THREE.Color(sky.fogTint ?? preset.background);
    if (nighttime) {
      fogColor.multiplyScalar(0.22);
      backgroundColor.multiplyScalar(0.2);
    }

    scene.background = backgroundColor;
    scene.fog = new THREE.Fog(fogColor, sky.fogNear, sky.fogFar);
    const interiorScale = interior && time === "night" ? 0.72 : 1;
    gl.toneMappingExposure = preset.exposure * sky.exposureScale * interiorScale;
  }, [scene, gl, time, weather, interior]);

  return null;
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
  areaKey,
  mode,
  tier = "B",
  fallback = false,
  onLockFailed,
  sound = true,
  time = "evening",
  weather = "sunny",
  rainIntensity = 0.6,
  focusedId,
  onSelect,
  shadows = false,
  maxDpr = 1.5,
  revealObjectId = null,
}: WorldCanvasProps) {
  useMemo(() => {
    setTextureQuality(tier === "C" ? 128 : tier === "B" ? 192 : 256);
  }, [tier]);

  const layout = AREA_LAYOUT[areaKey] ?? AREA_LAYOUT.home;
  const colliders = useMemo(() => buildAreaColliders(areaKey), [areaKey]);
  const orbitRef = useRef<OrbitControlsImpl | null>(null);

  // 出現演出: 対象の物体が今のエリアにあればカメラ誘導を行う
  const reveal: RevealTarget | null = useMemo(() => {
    if (!revealObjectId || areaKey === "home_interior") return null;
    const object = world.objects.find((entry) => entry.id === revealObjectId);
    if (!object) return null;
    const homeAreas = areaKey === "home" || areaKey === "garden";
    const visible = homeAreas
      ? object.areaKey === "home" || object.areaKey === "garden"
      : object.areaKey === areaKey;
    return visible ? buildRevealTarget(object) : null;
  }, [revealObjectId, areaKey, world.objects]);

  const revealing = useRevealStore(
    (state) => reveal !== null && state.spawnId === reveal?.objectId,
  );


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
        far: 400,
        position: mode === "walk" ? [0, 1.65, layout.spawn[1]] : layout.orbit,
      }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.18 }}
      onCreated={({ scene }) => {
        scene.background = new THREE.Color(
          WEATHER_PRESETS[weather].fogTint ?? TIME_PRESETS[time].background,
        );
        scene.fog = new THREE.Fog(
          WEATHER_PRESETS[weather].fogTint ?? TIME_PRESETS[time].fog,
          WEATHER_PRESETS[weather].fogNear,
          WEATHER_PRESETS[weather].fogFar,
        );
      }}
    >
      <WorldProbe />
      <TimeEnvironment time={time} weather={weather} interior={areaKey === "home_interior"} />
      <Suspense fallback={null}>
        {areaKey === "home_interior" ? (
          <InteriorScene
            objects={world.objects}
            focusedId={focusedId}
            onSelect={onSelect}
            time={time}
          />
        ) : (
          <WorldScene
            world={world}
            areaKey={areaKey}
            focusedId={focusedId}
            onSelect={onSelect}
            tier={tier}
            time={time}
            weather={weather}
            rainIntensity={rainIntensity}
          />
        )}
      </Suspense>

      {reveal ? (
        <RevealSequence target={reveal} colliders={colliders} handoffPlayer={mode === "walk"} />
      ) : null}

      {mode === "walk" ? (
        <PlayerControls
          colliders={colliders}
          interactables={interactables}
          spawn={layout.spawn}
          disabled={revealing}
          fallback={fallback}
          onLockFailed={onLockFailed}
          sound={sound}
          snow={weather === "snow"}
        />
      ) : revealing ? null : (
        <OrbitControls
          ref={orbitRef}
          target={reveal ? [reveal.x, reveal.targetY, reveal.z] : [0, 1.6, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.5}
          zoomSpeed={0.7}
          minDistance={areaKey === "home_interior" ? 1.2 : 5.5}
          maxDistance={areaKey === "home_interior" ? 4.6 : 34}
          maxPolarAngle={Math.PI * 0.48}
          minPolarAngle={Math.PI * 0.16}
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
        />
      )}
    </Canvas>
  );
}