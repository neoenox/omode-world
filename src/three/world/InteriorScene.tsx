import { Suspense, useMemo } from "react";
import * as THREE from "three";
import type { WorldObject } from "@shared/types/world";
import { LabelArtwork, ImageArtwork } from "../exhibits/ExhibitFrame";
import { ContactShadow } from "./decor";
import { woodTexture } from "./textures";
import type { TimeOfDay } from "./timeOfDay";

const ROOM = { width: 10, depth: 7, height: 3.2 };

interface InteriorSceneProps {
  objects: WorldObject[];
  focusedId?: string | null;
  onSelect?: (memoryId: string) => void;
  time?: TimeOfDay;
}

function slotFor(index: number): { x: number; y: number; z: number; rotY: number } {
  const perRow = 4;
  const row = Math.floor(index / perRow);
  const column = index % perRow;
  return {
    x: -3.3 + column * 2.2,
    y: 2.35 - row * 0.95,
    z: -ROOM.depth / 2 + 0.2,
    rotY: 0,
  };
}

function InteriorFrame({
  object,
  index,
  focused,
  onSelect,
}: {
  object: WorldObject;
  index: number;
  focused: boolean;
  onSelect?: (memoryId: string) => void;
}) {
  const slot = slotFor(index);
  const memory = object.memory;

  return (
    <group position={[slot.x, slot.y, slot.z]} rotation={[0, slot.rotY, 0]}>
      <mesh position={[0, 0, -0.05]} castShadow>
        <boxGeometry args={[1.36, 1.06, 0.08]} />
        <meshStandardMaterial color="#5a4030" roughness={0.65} />
      </mesh>
      <group position={[0, 0, 0.01]} scale={0.86}>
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
      <mesh
        position={[0, 0, 0.03]}
        onPointerDown={(event) => {
          event.stopPropagation();
          if (memory && onSelect) onSelect(memory.id);
        }}
      >
        <planeGeometry args={[1.5, 1.2]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {focused ? (
        <mesh position={[0, 0, 0.04]}>
          <planeGeometry args={[1.44, 1.14]} />
          <meshBasicMaterial color="#ffd9b0" transparent opacity={0.28} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
}

function Sofa({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  const wood = useMemo(() => woodTexture(), []);
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.5, 0.95]} />
        <meshStandardMaterial color="#8d9a86" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.78, -0.38]} castShadow>
        <boxGeometry args={[2.3, 0.72, 0.22]} />
        <meshStandardMaterial color="#7d8a76" roughness={0.95} />
      </mesh>
      {[-1.1, 1.1].map((x) => (
        <mesh key={x} position={[x, 0.55, 0]} castShadow>
          <boxGeometry args={[0.18, 0.76, 0.95]} />
          <meshStandardMaterial color="#7d8a76" roughness={0.95} />
        </mesh>
      ))}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.68, -0.16]} rotation-x={-0.12} castShadow>
          <boxGeometry args={[0.94, 0.18, 0.68]} />
          <meshStandardMaterial color="#e9dcc4" roughness={0.95} />
        </mesh>
      ))}
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} position={[x, 0.08, 0.28]}>
          <boxGeometry args={[0.1, 0.16, 0.1]} />
          <meshStandardMaterial map={wood} color="#8a6a4f" roughness={0.9} />
        </mesh>
      ))}
      <ContactShadow size={3.2} opacity={0.32} />
    </group>
  );
}

const BOOK_COLORS = ["#b5714f", "#5d6b52", "#c9a227", "#7a8fa6", "#a06a8a", "#5f8c7a"];

function Shelf({ position, rotationY = 0, books }: { position: [number, number, number]; rotationY?: number; books: number }) {
  const wood = useMemo(() => woodTexture(), []);
  const items = Math.min(books, 12);

  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 0.95, -0.16]} castShadow receiveShadow>
        <boxGeometry args={[1.7, 1.9, 0.08]} />
        <meshStandardMaterial map={wood} color="#a07c58" roughness={0.85} />
      </mesh>
      {[-0.75, -0.2, 0.4, 0.9].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <boxGeometry args={[1.7, 0.06, 0.5]} />
          <meshStandardMaterial map={wood} color="#b08a63" roughness={0.85} />
        </mesh>
      ))}
      {[-0.81, 0.81].map((x) => (
        <mesh key={x} position={[x, 0.95, 0]} castShadow>
          <boxGeometry args={[0.08, 1.9, 0.5]} />
          <meshStandardMaterial map={wood} color="#a07c58" roughness={0.85} />
        </mesh>
      ))}
      {Array.from({ length: items }, (_, index) => {
        const row = Math.floor(index / 4);
        const col = index % 4;
        return (
          <mesh key={index} position={[-0.55 + col * 0.34, 0.63 + row * 0.6, 0.04]} castShadow>
            <boxGeometry args={[0.16, 0.3, 0.24]} />
            <meshStandardMaterial color={BOOK_COLORS[index % BOOK_COLORS.length]} roughness={0.9} />
          </mesh>
        );
      })}
      <mesh position={[0.45, 1.24, 0.06]}>
        <boxGeometry args={[0.5, 0.38, 0.03]} />
        <meshStandardMaterial color="#f6efe3" roughness={0.9} />
      </mesh>
      <ContactShadow size={2.2} opacity={0.3} />
    </group>
  );
}

function FloorLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.03, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.3, 0.06, 12]} />
        <meshStandardMaterial color="#4a4038" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 1.6, 8]} />
        <meshStandardMaterial color="#6b5a48" roughness={0.7} metalness={0.2} />
      </mesh>
      <mesh position={[0, 1.68, 0]} castShadow>
        <coneGeometry args={[0.42, 0.5, 16, 1, true]} />
        <meshStandardMaterial color="#f4e8d2" side={THREE.DoubleSide} emissive="#ffe6b0" emissiveIntensity={0.28} roughness={0.8} />
      </mesh>
      <pointLight position={[0, 1.55, 0]} intensity={9} distance={8} decay={2} color="#ffe6b8" />
      <ContactShadow size={1.2} opacity={0.3} />
    </group>
  );
}

function CornerPlant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.4, 10]} />
        <meshStandardMaterial color="#a3725a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.04, 10]} />
        <meshStandardMaterial color="#4f3a2a" roughness={1} />
      </mesh>
      {[0, 1, 2, 3, 4].map((index) => {
        const angle = (index / 5) * Math.PI * 2;
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.18, 0.75 + (index % 2) * 0.12, Math.sin(angle) * 0.18]}
            rotation={[0.3, angle, 0.4]}
            scale={[1, 0.4, 0.7]}
            castShadow
          >
            <sphereGeometry args={[0.22, 8, 6]} />
            <meshStandardMaterial color={index % 2 === 0 ? "#5f8c4c" : "#6f9c58"} roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
}

/** 家の中。外の壁に飾った絵を、室内の壁に並べて鑑賞する。 */
/** 外の明るさが分かる窓。夜は藍色に沈む。 */
function WindowPanel({
  position,
  time,
  rotationY = 0,
}: {
  position: [number, number, number];
  time: TimeOfDay;
  rotationY?: number;
}) {
  const night = time === "night";
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh>
        <planeGeometry args={[2.1, 1.4]} />
        <meshStandardMaterial
          color={night ? "#0f1b30" : "#cfe6f5"}
          emissive={night ? "#1b3054" : "#e4f2fa"}
          emissiveIntensity={night ? 0.55 : 0.4}
          roughness={0.6}
        />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[2.18, 0.06]} />
        <meshStandardMaterial color="#e9dfcc" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[0.06, 1.48]} />
        <meshStandardMaterial color="#e9dfcc" roughness={0.9} />
      </mesh>
      {[
        [0, 0.73, 2.28, 0.08],
        [0, -0.73, 2.28, 0.08],
        [-1.08, 0, 0.08, 1.56],
        [1.08, 0, 0.08, 1.56],
      ].map(([x, y, width, height], index) => (
        <mesh key={index} position={[x, y, 0.02]}>
          <planeGeometry args={[width, height]} />
          <meshStandardMaterial color="#f2e9d8" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

export function InteriorScene({
  objects,
  focusedId = null,
  onSelect,
  time = "evening",
}: InteriorSceneProps) {
  const framed = objects.filter(
    (object) => object.areaKey === "home" && object.objectType === "framed_art",
  );

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM.width, ROOM.depth]} />
        <meshStandardMaterial color="#8a6547" roughness={0.9} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, ROOM.height, 0]}>
        <planeGeometry args={[ROOM.width, ROOM.depth]} />
        <meshStandardMaterial color="#efe6d8" roughness={1} />
      </mesh>

      {/* 壁 */}
      <mesh position={[0, ROOM.height / 2, -ROOM.depth / 2]}>
        <boxGeometry args={[ROOM.width, ROOM.height, 0.2]} />
        <meshStandardMaterial color="#f3ece1" roughness={0.95} />
      </mesh>
      <mesh position={[0, ROOM.height / 2, ROOM.depth / 2]}>
        <boxGeometry args={[ROOM.width, ROOM.height, 0.2]} />
        <meshStandardMaterial color="#ece3d5" roughness={0.95} />
      </mesh>
      <mesh position={[-ROOM.width / 2, ROOM.height / 2, 0]}>
        <boxGeometry args={[0.2, ROOM.height, ROOM.depth]} />
        <meshStandardMaterial color="#f3ece1" roughness={0.95} />
      </mesh>
      <mesh position={[ROOM.width / 2, ROOM.height / 2, 0]}>
        <boxGeometry args={[0.2, ROOM.height, ROOM.depth]} />
        <meshStandardMaterial color="#f3ece1" roughness={0.95} />
      </mesh>

      {/* 絨毯とテーブル */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0.4]}>
        <planeGeometry args={[4.2, 3]} />
        <meshStandardMaterial color="#7a5647" roughness={1} />
      </mesh>
      <mesh position={[0, 0.28, 0.8]} castShadow>
        <boxGeometry args={[1.6, 0.08, 0.9]} />
        <meshStandardMaterial color="#8a6a4f" roughness={0.8} />
      </mesh>
      {[-0.65, 0.65].map((x) => (
        <mesh key={x} position={[x, 0.14, 0.8]}>
          <boxGeometry args={[0.08, 0.28, 0.8]} />
          <meshStandardMaterial color="#6d4f39" roughness={0.9} />
        </mesh>
      ))}

      {/* 入口（外へ） */}
      <mesh position={[0, 1.05, ROOM.depth / 2 - 0.12]}>
        <boxGeometry args={[1.2, 2.1, 0.08]} />
        <meshStandardMaterial color="#6d4a33" roughness={0.7} />
      </mesh>

      <Sofa position={[-3.9, 0, 0.2]} rotationY={Math.PI / 2} />
      <Shelf position={[4.4, 0, -1.4]} rotationY={-Math.PI / 2} books={framed.length} />
      <FloorLamp position={[4.2, 0, 1.9]} />
      <CornerPlant position={[-4.4, 0, 2.3]} />

      {framed.map((object, index) => (
        <InteriorFrame
          key={object.id}
          object={object}
          index={index}
          focused={Boolean(object.memory && object.memory.id === focusedId)}
          onSelect={onSelect}
        />
      ))}

      <pointLight
        position={[0, ROOM.height - 0.5, 0.6]}
        intensity={time === "night" ? 6 : 16}
        distance={14}
        decay={2}
        color="#ffe1b6"
      />
      <pointLight
        position={[-3, ROOM.height - 0.6, -1]}
        intensity={time === "night" ? 3.5 : 8}
        distance={10}
        decay={2}
        color="#ffedcf"
      />
      <hemisphereLight
        args={
          time === "night"
            ? ["#26344a", "#1a140e", 0.1]
            : ["#fdf3e4", "#6b5a48", 0.7]
        }
      />
      <WindowPanel
        position={[4.15, 1.9, -ROOM.depth / 2 + 0.08]}
        time={time}
        rotationY={0}
      />
    </>
  );
}