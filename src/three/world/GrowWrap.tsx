import { useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";

export const GROW_SECONDS = 1.15;

function easeOutBack(t: number): number {
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

/**
 * 物体をゼロからスケールアップして出現させる。
 * あわせて灯りがともり、光の粒が立ちのぼる。
 * タイムラインは startAt（three clock の経過秒）から始まる。
 */
export function GrowWrap({
  startAt,
  baseScale = 1,
  centerY = 0.8,
  lightDistance = 7,
  onPointerDown,
  children,
}: {
  startAt: number;
  baseScale?: number;
  centerY?: number;
  lightDistance?: number;
  onPointerDown?: (event: ThreeEvent<PointerEvent>) => void;
  children: ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const motes = useRef<THREE.InstancedMesh>(null);
  const moteMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const scratch = useMemo(
    () => ({
      object: new THREE.Object3D(),
      offsets: Array.from({ length: 14 }, (_, index) => {
        const angle = (index / 14) * Math.PI * 2 + (index % 3) * 0.4;
        return {
          x: Math.cos(angle) * (0.35 + (index % 4) * 0.14),
          z: Math.sin(angle) * (0.35 + (index % 4) * 0.14),
          speed: 0.65 + (index % 5) * 0.18,
          size: 0.035 + (index % 3) * 0.012,
        };
      }),
    }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime - startAt;
    const progress = Math.max(0, Math.min(t / GROW_SECONDS, 1));
    const scale = t <= 0 ? 0.0001 : Math.max(0.0001, easeOutBack(progress) * baseScale);
    group.current?.scale.setScalar(scale);

    if (light.current) {
      light.current.intensity =
        t <= 0 ? 0 : t < 2.2 ? 3.4 * Math.sin(progress * Math.PI * 0.5) : Math.max(0, 3.4 * (1 - (t - 2.2) / 1.6));
    }

    if (motes.current && moteMaterial.current) {
      const visible = t > 0 && t < 2.4;
      motes.current.visible = visible;
      if (visible) {
        moteMaterial.current.opacity = 0.85 * Math.max(0, 1 - t / 2.4);
        scratch.offsets.forEach((mote, index) => {
          scratch.object.position.set(
            mote.x,
            0.15 + t * mote.speed + Math.sin(t * 3 + index) * 0.04,
            mote.z,
          );
          const s = mote.size * Math.max(0.3, 1 - t / 2.6);
          scratch.object.scale.setScalar(s);
          scratch.object.updateMatrix();
          motes.current!.setMatrixAt(index, scratch.object.matrix);
        });
        motes.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <>
      <group ref={group} onPointerDown={onPointerDown}>
        {children}
      </group>
      <pointLight
        ref={light}
        position={[0, centerY + 0.4, 0]}
        color="#ffd9a0"
        intensity={0}
        distance={lightDistance}
        decay={1.6}
      />
      <instancedMesh ref={motes} args={[undefined, undefined, 14]} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial
          ref={moteMaterial}
          color="#ffe6b8"
          transparent
          opacity={0.8}
          toneMapped={false}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}
