import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { woodTexture } from "./textures";

/** 低木。家の基礎まわりに置く。 */
function Bush({
  position,
  scale = 1,
  tint = "#5f7d48",
}: {
  position: [number, number, number];
  scale?: number;
  tint?: string;
}) {
  const blobs = useMemo(
    () =>
      [
        [0, 0.34, 0, 0.52],
        [0.34, 0.28, 0.14, 0.4],
        [-0.3, 0.3, -0.1, 0.44],
        [0.06, 0.5, -0.16, 0.34],
      ] as const,
    [],
  );

  return (
    <group position={position} scale={scale}>
      {blobs.map(([x, y, z, r], index) => (
        <mesh key={index} position={[x, y, z]} castShadow receiveShadow>
          <sphereGeometry args={[r, 10, 8]} />
          <meshStandardMaterial
            color={index % 2 === 0 ? tint : "#6d8b55"}
            roughness={1}
            flatShading
          />
        </mesh>
      ))}
    </group>
  );
}

/** 花壇。石の縁取りと土、小さな花。 */
function FlowerBed({
  position,
  rotationY = 0,
  flowers = ["#f2c8cf", "#f6e2a8", "#d9c7ef", "#f4b183"],
}: {
  position: [number, number, number];
  rotationY?: number;
  flowers?: string[];
}) {
  const stones = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => {
        const angle = (index / 12) * Math.PI * 2;
        return {
          x: Math.cos(angle) * 0.86,
          z: Math.sin(angle) * 0.52,
          rot: angle,
          shade: index % 2 === 0 ? "#c9bda7" : "#bdb098",
        };
      }),
    [],
  );

  const blooms = useMemo(
    () =>
      Array.from({ length: 11 }, (_, index) => {
        const angle = index * 2.39996;
        const radius = 0.18 + ((index * 13) % 100) / 100 * 0.5;
        return {
          x: Math.cos(angle) * radius,
          z: Math.sin(angle) * radius * 0.62,
          h: 0.18 + ((index * 7) % 100) / 100 * 0.16,
          color: flowers[index % flowers.length],
        };
      }),
    [flowers],
  );

  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.92, 0.92, 0.08, 18]} />
        <meshStandardMaterial color="#6b5842" roughness={1} />
      </mesh>
      {stones.map((stone, index) => (
        <mesh
          key={index}
          position={[stone.x, 0.1, stone.z]}
          rotation-y={stone.rot}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.24, 0.14, 0.16]} />
          <meshStandardMaterial color={stone.shade} roughness={1} flatShading />
        </mesh>
      ))}
      {blooms.map((bloom, index) => (
        <group key={index} position={[bloom.x, 0.08, bloom.z]}>
          <mesh position={[0, bloom.h / 2, 0]}>
            <cylinderGeometry args={[0.012, 0.014, bloom.h, 4]} />
            <meshStandardMaterial color="#5f7d48" roughness={1} />
          </mesh>
          <mesh position={[0, bloom.h * 0.55, 0]} scale={[1, 0.55, 1]}>
            <sphereGeometry args={[0.07, 6, 5]} />
            <meshStandardMaterial color="#5f7d48" roughness={1} flatShading />
          </mesh>
          <mesh position={[0, bloom.h + 0.03, 0]} castShadow>
            <sphereGeometry args={[0.05, 7, 6]} />
            <meshStandardMaterial color={bloom.color} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** ポスト。 */
function Mailbox({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  const wood = useMemo(() => woodTexture(), []);
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.1, 0.9, 0.1]} />
        <meshStandardMaterial map={wood} color="#a5845c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.98, 0]} castShadow>
        <boxGeometry args={[0.34, 0.24, 0.46]} />
        <meshStandardMaterial color="#7d8f9c" roughness={0.55} metalness={0.25} />
      </mesh>
      <mesh position={[0, 1.12, 0.02]} rotation-x={-0.12} castShadow>
        <boxGeometry args={[0.36, 0.06, 0.48]} />
        <meshStandardMaterial color="#93a4b0" roughness={0.5} metalness={0.3} />
      </mesh>
      <mesh position={[0.2, 1.02, 0]}>
        <boxGeometry args={[0.03, 0.16, 0.1]} />
        <meshStandardMaterial color="#c4563f" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** 道あかり。灯りは自発光で、影は落とさない。 */
function PathLantern({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.065, 1.24, 8]} />
        <meshStandardMaterial color="#3f3a33" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.32, 0]} castShadow>
        <boxGeometry args={[0.26, 0.3, 0.26]} />
        <meshStandardMaterial color="#2f2b26" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.32, 0]}>
        <boxGeometry args={[0.2, 0.24, 0.2]} />
        <meshStandardMaterial
          color="#ffd9a0"
          emissive="#ffbe6e"
          emissiveIntensity={1.6}
          roughness={0.4}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 1.52, 0]}>
        <coneGeometry args={[0.22, 0.14, 4]} />
        <meshStandardMaterial color="#2f2b26" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.32, 0]}>
        <sphereGeometry args={[0.42, 10, 8]} />
        <meshBasicMaterial color="#ffca85" transparent opacity={0.1} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** ベンチ。木の板と鉄の脚。 */
function GardenBench({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  const wood = useMemo(() => woodTexture(), []);
  return (
    <group position={position} rotation-y={rotationY}>
      {[-0.18, 0, 0.18].map((offset) => (
        <mesh key={offset} position={[0, 0.44, offset]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 0.05, 0.14]} />
          <meshStandardMaterial map={wood} color="#c9a978" roughness={0.85} />
        </mesh>
      ))}
      {[0.62, 0.78].map((y) => (
        <mesh key={y} position={[0, y, -0.26]} castShadow>
          <boxGeometry args={[1.5, 0.12, 0.04]} />
          <meshStandardMaterial map={wood} color="#c9a978" roughness={0.85} />
        </mesh>
      ))}
      {[-0.6, 0.6].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.22, 0.12]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.07]} />
            <meshStandardMaterial color="#3f3a33" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.22, -0.2]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.07]} />
            <meshStandardMaterial color="#3f3a33" roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** 遠景の木。近景の木より軽い。 */
function FarTree({
  position,
  scale = 1,
  tint = "#4f6b40",
}: {
  position: [number, number, number];
  scale?: number;
  tint?: string;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.26, 2.8, 6]} />
        <meshStandardMaterial color="#6b5237" roughness={1} />
      </mesh>
      <mesh position={[0, 3.5, 0]} castShadow>
        <icosahedronGeometry args={[1.5, 0]} />
        <meshStandardMaterial color={tint} roughness={1} flatShading />
      </mesh>
      <mesh position={[0.7, 3.0, 0.4]} castShadow>
        <icosahedronGeometry args={[0.95, 0]} />
        <meshStandardMaterial color="#5d7a4a" roughness={1} flatShading />
      </mesh>
      <mesh position={[-0.8, 3.1, -0.3]} castShadow>
        <icosahedronGeometry args={[0.85, 0]} />
        <meshStandardMaterial color="#56703f" roughness={1} flatShading />
      </mesh>
    </group>
  );
}

/** 家のまわりの静的な小物。記録のアンカーと重ならない位置にだけ置く。 */
export function GardenProps() {
  return (
    <group>
      <Bush position={[-4.7, 0, -2.5]} scale={1.05} tint="#5a7746" />
      <Bush position={[4.7, 0, -2.5]} scale={1.1} tint="#63814c" />
      <Bush position={[-5.6, 0, 0.4]} scale={0.85} tint="#5f7d48" />
      <Bush position={[5.4, 0, -1.3]} scale={0.8} tint="#6b8a51" />
      <Bush position={[-7.6, 0, 12.1]} scale={0.95} tint="#5d7b47" />
      <Bush position={[7.6, 0, 12.1]} scale={0.9} tint="#66844e" />
      <Bush position={[-10.4, 0, 7.6]} scale={0.75} tint="#5a7746" />

      <FlowerBed position={[-2.75, 0, -2.15]} />
      <FlowerBed position={[2.75, 0, -2.15]} flowers={["#f6e2a8", "#f2c8cf", "#f4b183", "#e7d2f5"]} />

      <Mailbox position={[2.9, 0, 12.2]} rotationY={-0.25} />
      <PathLantern position={[-1.42, 0, 8.1]} />
      <PathLantern position={[1.42, 0, 1.1]} />
      <GardenBench position={[9.7, 0, -1.9]} rotationY={-1.05} />
      <FarTree position={[-12.6, 0, -3.4]} scale={0.85} tint="#5b7a45" />
      <FarTree position={[12.4, 0, 2.2]} scale={0.7} tint="#527046" />
    </group>
  );
}

/** 柵の外の遠景。空の抜けを埋める。 */
export function DistantTrees({ count = 8 }: { count?: number }) {
  const trees = useMemo(() => {
    const spots: Array<[number, number, number, string]> = [
      [-15, -9, 1.5, "#4f6b40"],
      [15, -11, 1.7, "#48613a"],
      [-17, 3, 1.3, "#567046"],
      [17, 5, 1.45, "#4d6840"],
      [-13, 17, 1.2, "#527045"],
      [13, 18, 1.35, "#47623c"],
      [-21, -3, 1.8, "#44603a"],
      [21, -2, 1.6, "#4b6740"],
      [-9, -17, 1.4, "#4f6b40"],
      [9, -17, 1.55, "#47623c"],
    ];
    return spots.slice(0, count);
  }, [count]);

  return (
    <group>
      {trees.map(([x, z, scale, tint], index) => (
        <FarTree key={index} position={[x, 0, z]} scale={scale} tint={tint} />
      ))}
    </group>
  );
}

/** 雨・雪。カメラの周りに降らせて、地面に着いたら上へ戻す。 */
export function Precipitation({
  kind,
  count = 1000,
}: {
  kind: "rain" | "snow";
  count?: number;
}) {
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const { camera } = useThree();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 36,
        z: (Math.random() - 0.5) * 36,
        y: Math.random() * 18,
        speed: kind === "rain" ? 13 + Math.random() * 7 : 1.1 + Math.random() * 0.9,
        sway: Math.random() * Math.PI * 2,
        size: kind === "rain" ? 1 : 0.6 + Math.random() * 0.8,
      })),
    [count, kind],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (group.current) {
      group.current.position.set(camera.position.x, 0, camera.position.z);
    }
    const instance = mesh.current;
    if (!instance) return;

    const elapsed = state.clock.elapsedTime;
    particles.forEach((particle, index) => {
      particle.y -= particle.speed * dt;
      if (particle.y < 0) {
        particle.y += 18;
        particle.x = (Math.random() - 0.5) * 36;
        particle.z = (Math.random() - 0.5) * 36;
      }
      const sway = kind === "snow" ? Math.sin(elapsed * 0.9 + particle.sway) * 0.7 : 0;
      dummy.position.set(particle.x + sway, particle.y, particle.z);
      dummy.rotation.set(kind === "snow" ? 0 : 0.1, 0, kind === "snow" ? 0 : 0.08);
      dummy.scale.setScalar(particle.size);
      dummy.updateMatrix();
      instance.setMatrixAt(index, dummy.matrix);
    });
    instance.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
        {kind === "rain" ? (
          <boxGeometry args={[0.014, 0.46, 0.014]} />
        ) : (
          <sphereGeometry args={[0.03, 5, 4]} />
        )}
        <meshBasicMaterial
          color={kind === "rain" ? "#cfe2ef" : "#ffffff"}
          transparent
          opacity={kind === "rain" ? 0.45 : 0.9}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
