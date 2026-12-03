import { useMemo } from "react";
import type { SceneRoom } from "@shared/types/api";
import { buildWalls, type RoomLayout } from "../museumLayout";
import { ExhibitFrame } from "../exhibits/ExhibitFrame";

interface RoomShellProps {
  room: SceneRoom;
  layout: RoomLayout;
  focusedId: string | null;
  onSelect?: (id: string) => void;
}

export function RoomShell({ room, layout, focusedId, onSelect }: RoomShellProps) {
  const [cx, cz] = layout.center;
  const walls = useMemo(() => buildWalls(layout), [layout]);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[layout.width, layout.depth]} />
        <meshStandardMaterial color={layout.floorColor} roughness={0.92} />
      </mesh>

      <mesh rotation-x={Math.PI / 2} position={[cx, layout.height, cz]}>
        <planeGeometry args={[layout.width, layout.depth]} />
        <meshStandardMaterial color={layout.ceilingColor} roughness={1} />
      </mesh>

      {walls.map((wall, index) => (
        <mesh key={`wall-${index}`} position={[wall.x, layout.height / 2, wall.z]} receiveShadow castShadow>
          <boxGeometry args={[wall.width, layout.height, wall.depth]} />
          <meshStandardMaterial color={layout.wallColor} roughness={0.95} />
        </mesh>
      ))}

      {/* 幅木 */}
      {walls.map((wall, index) => (
        <mesh
          key={`base-${index}`}
          position={[wall.x, 0.06, wall.z]}
          scale={[wall.width * 0.99, 1, wall.depth * 0.99]}
        >
          <boxGeometry args={[1, 0.12, 1]} />
          <meshStandardMaterial color="#c9bba7" roughness={1} />
        </mesh>
      ))}

      {layout.fixtures.map((fixture, index) => {
        if (fixture.type === "rug") {
          return (
            <mesh
              key={`fixture-${index}`}
              rotation-x={-Math.PI / 2}
              position={[cx + fixture.x, 0.012, cz + fixture.z]}
            >
              <planeGeometry args={[fixture.width, fixture.depth]} />
              <meshStandardMaterial color="#7a5647" roughness={1} />
            </mesh>
          );
        }

        if (fixture.type === "bench") {
          const x = cx + fixture.x;
          const z = cz + fixture.z;
          return (
            <group key={`fixture-${index}`} position={[x, 0, z]}>
              <mesh position={[0, fixture.height / 2, 0]} castShadow>
                <boxGeometry args={[fixture.width, fixture.height, fixture.depth]} />
                <meshStandardMaterial color="#7b5a41" roughness={0.85} />
              </mesh>
              <mesh position={[0, fixture.height + 0.03, 0]}>
                <boxGeometry args={[fixture.width + 0.06, 0.06, fixture.depth + 0.06]} />
                <meshStandardMaterial color="#a8886a" roughness={0.8} />
              </mesh>
            </group>
          );
        }

        const x = cx + fixture.x;
        const z = cz + fixture.z;
        return (
          <group key={`fixture-${index}`} position={[x, 0, z]}>
            <mesh position={[0, fixture.height / 2, 0]} castShadow>
              <boxGeometry args={[fixture.width, fixture.height, fixture.depth]} />
              <meshStandardMaterial color="#8a6a4f" roughness={0.8} />
            </mesh>
            <mesh position={[0, fixture.height + 0.04, 0]}>
              <boxGeometry args={[fixture.width + 0.12, 0.08, fixture.depth + 0.12]} />
              <meshStandardMaterial color="#3a2c22" roughness={0.6} />
            </mesh>
          </group>
        );
      })}

      <group position={[cx, 0, cz]} name="exhibits">
        {room.slots.map((slot) => (
          <ExhibitFrame
            key={slot.id}
            slot={slot}
            focused={Boolean(slot.exhibit && slot.exhibit.id === focusedId)}
            onSelect={onSelect}
          />
        ))}
      </group>

      {[0.28, 0.72].map((ratio, index) => {
        const x = cx + (index === 0 ? -1 : 1) * layout.width * 0.22;
        const z = cz + (ratio - 0.5) * layout.depth * 0.5;
        return (
          <group key={`light-${index}`}>
            <pointLight
              position={[x, layout.height - 0.75, z]}
              intensity={11}
              distance={Math.max(layout.width, layout.depth) * 1.05}
              decay={2}
              color="#ffe9cc"
            />
            <mesh position={[x, layout.height - 0.03, z]} rotation-x={Math.PI / 2}>
              <planeGeometry args={[1.5, 0.5]} />
              <meshBasicMaterial color="#fff3dd" toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}