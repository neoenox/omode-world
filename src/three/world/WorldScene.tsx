import { Suspense, useMemo } from "react";
import * as THREE from "three";
import type { WorldObject, WorldSummary } from "@shared/types/world";
import { signTexture, woodTexture } from "./textures";
import { LabelArtwork, ImageArtwork } from "../exhibits/ExhibitFrame";
import {
  ArtTown,
  ContactShadow,
  DiscoveryIsle,
  Fence,
  Footprints,
  Ground,
  House,
  MemoryForest,
  Sky,
  Tree,
} from "./decor";
import { DistantTrees, GardenProps, Precipitation } from "./scenery";
import { TIME_PRESETS, WEATHER_PRESETS, type TimeOfDay, type Weather } from "./timeOfDay";
import type { QualityTier } from "../deviceProfile";
import { GrowWrap } from "./GrowWrap";
import { useRevealStore } from "@/stores/revealStore";

interface WorldSceneProps {
  world: WorldSummary;
  areaKey?: string;
  interactive?: boolean;
  focusedId?: string | null;
  onSelect?: (memoryId: string) => void;
  tier?: QualityTier;
  time?: TimeOfDay;
  weather?: Weather;
  rainIntensity?: number;
}

function renderObjectContent({
  object,
  focused,
  onSelect,
  wood,
  sign,
}: {
  object: WorldObject;
  focused: boolean;
  onSelect?: (memoryId: string) => void;
  wood: THREE.Texture;
  sign: THREE.Texture;
}) {
  const memory = object.memory;
  const handle =
    onSelect && memory
      ? (event: { stopPropagation: () => void }) => {
          event.stopPropagation();
          onSelect(memory.id);
        }
      : undefined;

  const position: [number, number, number] = [object.x, object.y, object.z];

  switch (object.objectType) {
    case "framed_art":
      return (
        <group position={position} rotation={[0, object.rotY, 0]} scale={object.scale}>
          <mesh position={[0, 0, -0.05]} castShadow>
            <boxGeometry args={[1.5, 1.2, 0.08]} />
            <meshStandardMaterial map={wood} color="#a07c58" roughness={0.6} />
          </mesh>
          {/* マット */}
          <mesh position={[0, 0, 0.005]}>
            <planeGeometry args={[1.4, 1.1]} />
            <meshStandardMaterial color="#faf5ea" roughness={0.9} />
          </mesh>
          <group position={[0, 0, 0.02]}>
            <Suspense
              fallback={
                <LabelArtwork
                  title={memory?.title ?? "記録"}
                  category={memory?.categoryName ?? ""}
                  date={memory?.eventDate ?? ""}
                />
              }
            >
              {memory?.thumbUrl ? (
                <ImageArtwork url={memory.thumbUrl} />
              ) : (
                <LabelArtwork
                  title={memory?.title ?? "記録"}
                  category={memory?.categoryName ?? ""}
                  date={memory?.eventDate ?? ""}
                />
              )}
            </Suspense>
          </group>
          {/* ガラス */}
          <mesh position={[0, 0, 0.035]}>
            <planeGeometry args={[1.43, 1.14]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.1} roughness={0.05} metalness={0.2} />
          </mesh>
          {/* 銘板 */}
          <mesh position={[0, -0.64, 0.02]}>
            <boxGeometry args={[0.36, 0.09, 0.02]} />
            <meshStandardMaterial color="#d8b25c" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.05]} onPointerDown={handle}>
            <planeGeometry args={[1.7, 1.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {focused ? (
            <mesh position={[0, 0, 0.06]}>
              <planeGeometry args={[1.68, 1.38]} />
              <meshBasicMaterial color="#ffd9b0" transparent opacity={0.25} toneMapped={false} />
            </mesh>
          ) : null}
        </group>
      );

    case "craft_stand":
      return (
        <group position={position} rotation={[0, object.rotY, 0]}>
          <mesh position={[0, 0.98, 0]} castShadow>
            <boxGeometry args={[1.05, 0.09, 0.8]} />
            <meshStandardMaterial map={wood} color="#b08a63" roughness={0.8} />
          </mesh>
          {[
            [-0.4, -0.3],
            [0.4, -0.3],
            [-0.4, 0.3],
            [0.4, 0.3],
          ].map(([x, z], index) => (
            <mesh key={index} position={[x, 0.48, z]}>
              <boxGeometry args={[0.07, 0.96, 0.07]} />
              <meshStandardMaterial map={wood} color="#8a6a4f" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[0.86, 0.06, 0.6]} />
            <meshStandardMaterial color="#6d4f39" roughness={0.9} />
          </mesh>
          <group position={[0, 1.3, 0]} scale={0.6}>
            <Suspense fallback={null}>
              {memory?.thumbUrl ? (
                <ImageArtwork url={memory.thumbUrl} />
              ) : (
                <LabelArtwork
                  title={memory?.title ?? "記録"}
                  category={memory?.categoryName ?? ""}
                  date={memory?.eventDate ?? ""}
                />
              )}
            </Suspense>
          </group>
          <mesh position={[0, 0, 0.06]} onPointerDown={handle}>
            <planeGeometry args={[1.2, 0.6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh position={[0, 1.3, 0.02]} onPointerDown={handle}>
            <planeGeometry args={[0.95, 0.85]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <ContactShadow size={1.8} opacity={0.35} />
        </group>
      );

    case "plant":
      return (
        <group position={position} rotation={[0, object.rotY, 0]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.09, 0.84, 6]} />
            <meshStandardMaterial color="#5f7d43" roughness={1} />
          </mesh>
          {[
            [0.22, 0.62, 0.12, 0.5],
            [-0.24, 0.72, -0.08, -0.6],
            [0.06, 0.86, 0.24, 0.2],
            [-0.12, 0.94, -0.2, -1.2],
          ].map(([x, y, z, rot], index) => (
            <mesh key={index} position={[x, y, z]} rotation={[0.4, rot, 0.5]} scale={[1, 0.45, 0.8]} castShadow>
              <sphereGeometry args={[0.26, 8, 6]} />
              <meshStandardMaterial color={index % 2 === 0 ? "#6f9c58" : "#5f8c4c"} roughness={1} />
            </mesh>
          ))}
          <mesh position={[0, 1.0, 0]} castShadow>
            <sphereGeometry args={[0.2, 10, 8]} />
            <meshStandardMaterial color="#7fae63" roughness={1} />
          </mesh>
          {[
            [0.16, 0.9, 0.14],
            [-0.14, 1.02, -0.1],
          ].map(([x, y, z], index) => (
            <mesh key={index} position={[x, y, z]}>
              <sphereGeometry args={[0.05, 6, 6]} />
              <meshStandardMaterial color="#d06a58" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 0.7, 0.3]} onPointerDown={handle}>
            <sphereGeometry args={[0.55, 8, 6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <ContactShadow size={1.4} opacity={0.3} />
        </group>
      );

    case "flower":
      return (
        <group position={position} rotation={[0, object.rotY, 0]}>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.018, 0.028, 0.4, 5]} />
            <meshStandardMaterial color="#5f7d43" roughness={1} />
          </mesh>
          <mesh position={[0.09, 0.16, 0]} rotation={[0, 0, -0.6]} scale={[1, 0.4, 0.6]}>
            <sphereGeometry args={[0.11, 8, 6]} />
            <meshStandardMaterial color="#6f9c58" roughness={1} />
          </mesh>
          {Array.from({ length: 5 }, (_, index) => {
            const angle = (index / 5) * Math.PI * 2;
            return (
              <mesh
                key={index}
                position={[Math.cos(angle) * 0.12, 0.45 + Math.sin(index) * 0.01, Math.sin(angle) * 0.12]}
                scale={[1, 0.45, 0.7]}
              >
                <sphereGeometry args={[0.09, 8, 6]} />
                <meshStandardMaterial color="#f2b7c8" roughness={0.9} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.46, 0]}>
            <sphereGeometry args={[0.06, 8, 6]} />
            <meshStandardMaterial color="#f5d06a" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.42, 0.24]} onPointerDown={handle}>
            <sphereGeometry args={[0.3, 8, 6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      );

    case "photo_ornament":
      return (
        <group position={position} rotation={[0, object.rotY, 0]} scale={0.42}>
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.5, 4]} />
            <meshStandardMaterial color="#b08a5a" metalness={0.3} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <torusGeometry args={[0.06, 0.018, 6, 12]} />
            <meshStandardMaterial color="#d8b25c" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, -0.03]}>
            <boxGeometry args={[1.3, 1.0, 0.06]} />
            <meshStandardMaterial map={wood} color="#a07c58" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.005]}>
            <planeGeometry args={[1.2, 0.9]} />
            <meshStandardMaterial color="#faf5ea" roughness={0.9} />
          </mesh>
          <group position={[0, 0, 0.02]}>
            <Suspense
              fallback={
                <LabelArtwork
                  title={memory?.title ?? "記録"}
                  category={memory?.categoryName ?? ""}
                  date={memory?.eventDate ?? ""}
                />
              }
            >
              {memory?.thumbUrl ? (
                <ImageArtwork url={memory.thumbUrl} />
              ) : (
                <LabelArtwork
                  title={memory?.title ?? "記録"}
                  category={memory?.categoryName ?? ""}
                  date={memory?.eventDate ?? ""}
                />
              )}
            </Suspense>
          </group>
          <mesh position={[0, 0, 0.03]} onPointerDown={handle}>
            <planeGeometry args={[1.5, 1.2]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      );

    case "signpost":
      return (
        <group position={position} rotation={[0, object.rotY, 0]}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 1.44, 8]} />
            <meshStandardMaterial map={wood} color="#8a6a4f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.42, 0]}>
            <coneGeometry args={[0.1, 0.14, 8]} />
            <meshStandardMaterial color="#b08a5a" roughness={0.8} />
          </mesh>
          <group position={[0, 1.36, 0]} rotation-y={0.14}>
            <mesh castShadow>
              <boxGeometry args={[1.15, 0.4, 0.06]} />
              <meshStandardMaterial map={wood} color="#e5d5b8" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0, 0.045]}>
              <planeGeometry args={[1.0, 0.3]} />
              <meshStandardMaterial map={sign} roughness={0.9} />
            </mesh>
          </group>
          <mesh position={[0, 1.1, 0.4]} onPointerDown={handle}>
            <boxGeometry args={[1.3, 1.6, 0.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <ContactShadow size={1.6} opacity={0.3} />
        </group>
      );

    default:
      return null;
  }
}

const GROW_CENTER_Y: Record<string, number> = {
  framed_art: 0,
  craft_stand: 1.0,
  plant: 0.55,
  flower: 0.35,
  photo_ornament: 0.2,
  signpost: 1.0,
};

function WorldObjectView({
  object,
  focused,
  onSelect,
}: {
  object: WorldObject;
  focused: boolean;
  onSelect?: (memoryId: string) => void;
}) {
  const wood = useMemo(() => woodTexture(), []);
  const memory = object.memory;
  const sign = useMemo(() => signTexture(memory?.title ?? "記録"), [memory?.title]);
  const spawnActive = useRevealStore((state) => state.spawnId === object.id);
  const growStart = useRevealStore((state) =>
    state.spawnId === object.id ? state.growStart : null,
  );

  const content = renderObjectContent({ object, focused, onSelect, wood, sign });
  if (!spawnActive) return content;
  // 出現演出の対象は、カメラが着いて成長が始まるまで隠す
  if (growStart === null) return null;

  return (
    <group position={[object.x, object.y, object.z]}>
      <GrowWrap
        startAt={growStart}
        centerY={GROW_CENTER_Y[object.objectType] ?? 0.7}
      >
        <group position={[-object.x, -object.y, -object.z]}>{content}</group>
      </GrowWrap>
    </group>
  );
}

export function WorldScene({
  world,
  areaKey = "home",
  focusedId = null,
  onSelect,
  tier = "B",
  time = "evening",
  weather = "sunny",
  rainIntensity = 0.6,
}: WorldSceneProps) {
  const isHome = areaKey === "home" || areaKey === "garden";
  const visibleAreas = isHome ? new Set(["home", "garden"]) : new Set([areaKey]);
  const grassCount = tier === "A" ? 14000 : tier === "B" ? 9000 : 4500;

  return (
    <>
      <Sky time={time} weather={weather} />
      <Ground
        areaKey={areaKey}
        grassCount={grassCount}
        weather={weather}
        rainIntensity={rainIntensity}
      />
      {isHome ? (
        <>
          <DistantTrees count={tier === "C" ? 4 : 8} />
          <House snow={weather === "snow"} />
          <Tree snow={weather === "snow"} />
          <Fence />
          <GardenProps />
        </>
      ) : null}
      {areaKey === "art_town" ? <ArtTown /> : null}
      {areaKey === "memory_forest" ? <MemoryForest /> : null}
      {areaKey === "discovery_isle" ? <DiscoveryIsle /> : null}

      <Footprints active={weather === "snow"} />

      {weather !== "sunny" ? (
        <Precipitation
          kind={weather}
          count={
            weather === "rain"
              ? tier === "A"
                ? 1600
                : tier === "B"
                  ? 1100
                  : 520
              : tier === "A"
                ? 900
                : tier === "B"
                  ? 620
                  : 300
          }
        />
      ) : null}

      {world.objects.filter((object) => visibleAreas.has(object.areaKey)).map((object) => (
        <WorldObjectView
          key={object.id}
          object={object}
          focused={Boolean(object.memory && object.memory.id === focusedId)}
          onSelect={onSelect}
        />
      ))}

      <hemisphereLight
        args={[
          TIME_PRESETS[time].hemisphere.sky,
          TIME_PRESETS[time].hemisphere.ground,
          TIME_PRESETS[time].hemisphere.intensity *
            (weather === "rain" ? 0.8 : weather === "snow" ? 0.95 : 1),
        ]}
      />
      <directionalLight
        position={TIME_PRESETS[time].light.position}
        intensity={TIME_PRESETS[time].light.intensity * WEATHER_PRESETS[weather].lightScale}
        color={TIME_PRESETS[time].light.color}
        castShadow
        shadow-mapSize={[1536, 1536]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0006}
      />
      <ambientLight intensity={TIME_PRESETS[time].ambient} />
    </>
  );
}