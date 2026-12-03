import { Suspense } from "react";
import type { WorldObject, WorldSummary } from "@shared/types/world";
import { LabelArtwork, ImageArtwork } from "../exhibits/ExhibitFrame";
import { AREA_LAYOUT, WORLD_LAYOUT } from "./worldLayout";

interface WorldSceneProps {
  world: WorldSummary;
  areaKey?: string;
  interactive?: boolean;
  focusedId?: string | null;
  onSelect?: (memoryId: string) => void;
}

const AREA_FLOOR: Record<string, string> = {
  home: "#7d9b62",
  garden: "#7d9b62",
  art_town: "#cfc3ad",
  memory_forest: "#5f7f4e",
  discovery_isle: "#d9c79c",
};

const GRASS = "#7d9b62";
const PATH = "#cdbfa6";

function Ground({ areaKey }: { areaKey: string }) {
  const size = AREA_LAYOUT[areaKey]?.ground ?? WORLD_LAYOUT.ground;
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial color={AREA_FLOOR[areaKey] ?? GRASS} roughness={1} />
      </mesh>

      {areaKey === "home" ? (
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, 0.012, (WORLD_LAYOUT.path.from + WORLD_LAYOUT.path.to) / 2]}
      >
        <planeGeometry
          args={[WORLD_LAYOUT.path.width, WORLD_LAYOUT.path.from - WORLD_LAYOUT.path.to]}
        />
        <meshStandardMaterial color={PATH} roughness={1} />
      </mesh>
      ) : null}

      {/* 草むら */}
      {areaKey === "home" || areaKey === "garden" ? Array.from({ length: 46 }, (_, index) => {
        const angle = index * 2.399;
        const radius = 6 + (index % 12) * 1.6;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius * 0.9 + 3;
        if (Math.abs(x) < 1.6 && z < 12 && z > -3) return null;
        return (
          <mesh key={index} position={[x, 0.12, z]} rotation-y={angle}>
            <coneGeometry args={[0.1, 0.3, 4]} />
            <meshStandardMaterial color="#6c8a52" roughness={1} />
          </mesh>
        );
      }) : null}
    </>
  );
}

export function House() {
  const { house } = WORLD_LAYOUT;
  return (
    <group position={[house.x, 0, house.z]}>
      <mesh position={[0, house.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[house.width, house.height, house.depth]} />
        <meshStandardMaterial color="#f0e4d2" roughness={0.95} />
      </mesh>

      {/* 屋根 */}
      <mesh position={[0, house.height + 0.9, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[house.width * 0.78, 1.9, 4]} />
        <meshStandardMaterial color="#a4553f" roughness={0.85} />
      </mesh>

      {/* ドア */}
      <mesh position={[0, 1.0, house.depth / 2 + 0.02]}>
        <boxGeometry args={[1.1, 2.0, 0.08]} />
        <meshStandardMaterial color="#6d4a33" roughness={0.7} />
      </mesh>

      {/* 窓 */}
      {[-2.2, 2.2].map((x) => (
        <mesh key={x} position={[x, 1.9, house.depth / 2 + 0.02]}>
          <boxGeometry args={[1.2, 1.0, 0.06]} />
          <meshStandardMaterial color="#9fc6d8" roughness={0.25} metalness={0.1} />
        </mesh>
      ))}
    </group>
  );
}

export function Tree() {
  const { tree } = WORLD_LAYOUT;
  return (
    <group position={[tree.x, 0, tree.z]}>
      <mesh position={[0, tree.trunkHeight / 2, 0]} castShadow>
        <cylinderGeometry args={[tree.trunkRadius * 0.8, tree.trunkRadius, tree.trunkHeight, 8]} />
        <meshStandardMaterial color="#7a5a3f" roughness={0.95} />
      </mesh>
      {[
        [0, 3.2, 0, 1.5],
        [-0.9, 2.9, 0.4, 1.05],
        [0.8, 3.0, -0.3, 1.1],
        [0.1, 3.7, 0.2, 0.95],
      ].map(([x, y, z, radius], index) => (
        <mesh key={index} position={[x, y, z]} castShadow>
          <sphereGeometry args={[radius, 14, 12]} />
          <meshStandardMaterial color={index % 2 === 0 ? "#4f7a42" : "#5f8c4c"} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function ArtTown() {
  return (
    <group>
      {[
        { x: 0, z: -6.3, width: 17, depth: 0.5, rotY: 0 },
        { x: -8.5, z: -1, width: 0.5, depth: 11, rotY: 0 },
        { x: 8.5, z: -1, width: 0.5, depth: 11, rotY: 0 },
      ].map((wall, index) => (
        <mesh key={index} position={[wall.x, 2, wall.z]} castShadow receiveShadow>
          <boxGeometry args={[wall.width, 4, wall.depth]} />
          <meshStandardMaterial color="#efe7da" roughness={0.95} />
        </mesh>
      ))}
      {[
        [-6.5, 6.5],
        [6.5, 6.5],
        [-6.5, 2.5],
        [6.5, 2.5],
      ].map(([x, z], index) => (
        <group key={index} position={[x, 0, z]}>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 2.8, 6]} />
            <meshStandardMaterial color="#4d3a2a" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.9, 0]}>
            <sphereGeometry args={[0.22, 8, 6]} />
            <meshStandardMaterial color="#ffe6b0" emissive="#ffd28a" emissiveIntensity={0.6} />
          </mesh>
        </group>
      ))}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.011, 4]}>
        <planeGeometry args={[6, 20]} />
        <meshStandardMaterial color="#ded2bb" roughness={1} />
      </mesh>
    </group>
  );
}

function ForestTree({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 1.6, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.42, 3.2, 8]} />
        <meshStandardMaterial color="#6b4f37" roughness={0.95} />
      </mesh>
      {[
        [0, 3.6, 0, 1.7],
        [-1.0, 3.2, 0.5, 1.15],
        [0.9, 3.3, -0.4, 1.2],
        [0.1, 4.2, 0.2, 1.0],
      ].map(([sx, sy, sz, radius], index) => (
        <mesh key={index} position={[sx, sy, sz]} castShadow>
          <sphereGeometry args={[radius, 14, 12]} />
          <meshStandardMaterial color={index % 2 === 0 ? "#4a7340" : "#587f49"} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function MemoryForest() {
  return (
    <group>
      <ForestTree x={-4} z={0} scale={1.05} />
      <ForestTree x={0} z={-1} scale={1.15} />
      <ForestTree x={4} z={0} scale={1.0} />
      <ForestTree x={-7} z={-4} scale={0.8} />
      <ForestTree x={7} z={-4} scale={0.85} />
    </group>
  );
}

function DiscoveryIsle() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.08, 0]}>
        <circleGeometry args={[26, 48]} />
        <meshStandardMaterial color="#6fa8c8" roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 0]}>
        <circleGeometry args={[13, 48]} />
        <meshStandardMaterial color="#d9c79c" roughness={1} />
      </mesh>
      {[
        [-9, 5, 0.6],
        [8.5, 6, 0.5],
        [10, -4, 0.45],
        [-10, -3, 0.5],
      ].map(([x, z, scale], index) => (
        <mesh key={index} position={[x, 0.25 * scale, z]} scale={scale} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#9a9488" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Fence() {
  const { fence } = WORLD_LAYOUT;
  const posts = Array.from({ length: 12 }, (_, index) => fence.xMin + (index * (fence.xMax - fence.xMin)) / 11);
  return (
    <group>
      {posts.map((x) => (
        <mesh key={x} position={[x, 0.45, fence.z]} castShadow>
          <boxGeometry args={[0.12, 0.9, 0.12]} />
          <meshStandardMaterial color="#d8c9ae" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0.62, fence.z]}>
        <boxGeometry args={[fence.xMax - fence.xMin, 0.08, 0.06]} />
        <meshStandardMaterial color="#d8c9ae" roughness={0.9} />
      </mesh>
    </group>
  );
}

function LabelPanel({
  title,
  category,
  width,
  height,
}: {
  title: string;
  category: string;
  width: number;
  height: number;
}) {
  return (
    <group>
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[width, height, 0.06]} />
        <meshStandardMaterial color="#5a4030" roughness={0.7} />
      </mesh>
      <group position={[0, 0, 0.01]} scale={[width / 1.34, height / 1.04, 1]}>
        <LabelArtwork title={title} category={category} date="" />
      </group>
    </group>
  );
}

function WorldObjectView({
  object,
  focused,
  onSelect,
}: {
  object: WorldObject;
  focused: boolean;
  onSelect?: (memoryId: string) => void;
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
            <meshStandardMaterial color="#5a4030" roughness={0.65} />
          </mesh>
          <group position={[0, 0, 0.01]}>
            <Suspense fallback={<LabelArtwork title={memory?.title ?? "記録"} category={memory?.categoryName ?? ""} date={memory?.eventDate ?? ""} />}>
              {memory?.thumbUrl ? (
                <ImageArtwork url={memory.thumbUrl} />
              ) : (
                <LabelArtwork title={memory?.title ?? "記録"} category={memory?.categoryName ?? ""} date={memory?.eventDate ?? ""} />
              )}
            </Suspense>
          </group>
          <mesh position={[0, 0, 0.02]} onPointerDown={handle}>
            <planeGeometry args={[1.7, 1.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {focused ? (
            <mesh position={[0, 0, 0.03]}>
              <planeGeometry args={[1.68, 1.38]} />
              <meshBasicMaterial color="#ffd9b0" transparent opacity={0.25} toneMapped={false} />
            </mesh>
          ) : null}
        </group>
      );

    case "craft_stand":
      return (
        <group position={position} rotation={[0, object.rotY, 0]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[1.0, 1.1, 0.8]} />
            <meshStandardMaterial color="#8a6a4f" roughness={0.85} />
          </mesh>
          <group position={[0, 1.35, 0]} scale={0.62}>
            <Suspense fallback={<LabelPanel title={memory?.title ?? "記録"} category={memory?.categoryName ?? ""} width={1.34} height={1.04} />}>
              {memory?.thumbUrl ? (
                <ImageArtwork url={memory.thumbUrl} />
              ) : (
                <LabelPanel title={memory?.title ?? "記録"} category={memory?.categoryName ?? ""} width={1.34} height={1.04} />
              )}
            </Suspense>
          </group>
          <mesh position={[0, 0.8, 0.45]} onPointerDown={handle}>
            <boxGeometry args={[1.2, 1.4, 0.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      );

    case "plant":
      return (
        <group position={position} rotation={[0, object.rotY, 0]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 0.9, 6]} />
            <meshStandardMaterial color="#5f7d43" roughness={1} />
          </mesh>
          <mesh position={[0, 0.95, 0]} castShadow>
            <sphereGeometry args={[0.42, 10, 8]} />
            <meshStandardMaterial color="#5f8c4c" roughness={1} />
          </mesh>
          <mesh position={[0.22, 0.78, 0.1]} castShadow>
            <sphereGeometry args={[0.26, 8, 6]} />
            <meshStandardMaterial color="#6f9c58" roughness={1} />
          </mesh>
          <mesh position={[0, 0.8, 0.4]} onPointerDown={handle}>
            <sphereGeometry args={[0.7, 8, 6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      );

    case "flower":
      return (
        <group position={position} rotation={[0, object.rotY, 0]}>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.02, 0.03, 0.4, 5]} />
            <meshStandardMaterial color="#5f7d43" roughness={1} />
          </mesh>
          <mesh position={[0, 0.45, 0]}>
            <sphereGeometry args={[0.14, 8, 6]} />
            <meshStandardMaterial color="#e7a0b4" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.45, 0]} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.16, 0.05, 6, 10]} />
            <meshStandardMaterial color="#f2c2cf" roughness={0.9} />
          </mesh>
        </group>
      );

    case "photo_ornament":
      return (
        <group position={position} rotation={[0, object.rotY, 0]} scale={0.42}>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.5, 4]} />
            <meshStandardMaterial color="#6b5138" />
          </mesh>
          <group position={[0, 0, 0]}>
            <mesh position={[0, 0, -0.03]}>
              <boxGeometry args={[1.3, 1.0, 0.06]} />
              <meshStandardMaterial color="#5a4030" roughness={0.65} />
            </mesh>
            <Suspense fallback={<LabelPanel title={memory?.title ?? "記録"} category={memory?.categoryName ?? ""} width={1.2} height={0.9} />}>
              {memory?.thumbUrl ? (
                <ImageArtwork url={memory.thumbUrl} />
              ) : (
                <LabelPanel title={memory?.title ?? "記録"} category={memory?.categoryName ?? ""} width={1.2} height={0.9} />
              )}
            </Suspense>
            <mesh position={[0, 0, 0.03]} onPointerDown={handle}>
              <planeGeometry args={[1.5, 1.2]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        </group>
      );

    case "signpost":
      return (
        <group position={position} rotation={[0, object.rotY, 0]}>
          <mesh position={[0, 0.7, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.08, 1.4, 6]} />
            <meshStandardMaterial color="#7a5a3f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.35, 0]} rotation-y={0.12} castShadow>
            <boxGeometry args={[1.05, 0.44, 0.06]} />
            <meshStandardMaterial color="#e5d5b8" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.35, 0.045]}>
            <planeGeometry args={[0.96, 0.36]} />
            <meshStandardMaterial color="#f6ecd9" roughness={0.9} />
          </mesh>
          <group position={[0, 1.35, 0.052]} scale={0.42}>
            <Suspense fallback={null}>
              <LabelArtwork
                title={memory?.title ?? "記録"}
                category={memory?.categoryName ?? ""}
                date=""
              />
            </Suspense>
          </group>
          <mesh position={[0, 1.1, 0.4]} onPointerDown={handle}>
            <boxGeometry args={[1.3, 1.6, 0.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      );

    default:
      return null;
  }
}

export function WorldScene({ world, areaKey = "home", focusedId = null, onSelect }: WorldSceneProps) {
  const isHome = areaKey === "home" || areaKey === "garden";
  const visibleAreas = isHome ? new Set(["home", "garden"]) : new Set([areaKey]);

  return (
    <>
      <Ground areaKey={areaKey} />
      {isHome ? (
        <>
          <House />
          <Tree />
          <Fence />
        </>
      ) : null}
      {areaKey === "art_town" ? <ArtTown /> : null}
      {areaKey === "memory_forest" ? <MemoryForest /> : null}
      {areaKey === "discovery_isle" ? <DiscoveryIsle /> : null}

      {world.objects.filter((object) => visibleAreas.has(object.areaKey)).map((object) => (
        <WorldObjectView
          key={object.id}
          object={object}
          focused={Boolean(object.memory && object.memory.id === focusedId)}
          onSelect={onSelect}
        />
      ))}

      <hemisphereLight args={["#eaf4ff", "#6b7b52", 1.15]} />
      <directionalLight
        position={[8, 14, 6]}
        intensity={2.1}
        color="#fff3dd"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />
      <ambientLight intensity={0.25} />
    </>
  );
}