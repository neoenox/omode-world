import { Suspense } from "react";
import type { WorldObject } from "@shared/types/world";
import { LabelArtwork, ImageArtwork } from "../exhibits/ExhibitFrame";

const ROOM = { width: 10, depth: 7, height: 3.2 };

interface InteriorSceneProps {
  objects: WorldObject[];
  focusedId?: string | null;
  onSelect?: (memoryId: string) => void;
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

/** 家の中。外の壁に飾った絵を、室内の壁に並べて鑑賞する。 */
export function InteriorScene({ objects, focusedId = null, onSelect }: InteriorSceneProps) {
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

      {framed.map((object, index) => (
        <InteriorFrame
          key={object.id}
          object={object}
          index={index}
          focused={Boolean(object.memory && object.memory.id === focusedId)}
          onSelect={onSelect}
        />
      ))}

      <pointLight position={[0, ROOM.height - 0.5, 0.6]} intensity={16} distance={14} decay={2} color="#ffe9cc" />
      <pointLight position={[-3, ROOM.height - 0.6, -1]} intensity={8} distance={10} decay={2} color="#fff0d8" />
      <hemisphereLight args={["#fdf3e4", "#6b5a48", 0.7]} />
    </>
  );
}