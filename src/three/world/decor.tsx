import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { AREA_LAYOUT, WORLD_LAYOUT } from "./worldLayout";
import { TIME_PRESETS, WEATHER_PRESETS, type TimeOfDay, type Weather } from "./timeOfDay";
import { useFootprints } from "@/stores/footprintStore";
import {
  grassTexture,
  patchTexture,
  plasterTexture,
  roofTexture,
  shadowTexture,
  stoneTexture,
  waterfallTexture,
  waterTexture,
  woodTexture,
} from "./textures";

/** 接地影。丸い柔らかい影を足元に落として立体感を出す。 */
export function ContactShadow({
  x = 0,
  z = 0,
  size = 3,
  opacity = 0.55,
}: {
  x?: number;
  z?: number;
  size?: number;
  opacity?: number;
}) {
  const texture = useMemo(() => shadowTexture(), []);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, 0.014, z]}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={texture} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

export function Sky({
  time = "evening",
  weather = "sunny",
}: {
  time?: TimeOfDay;
  weather?: Weather;
}) {
  const material = useMemo(() => {
    const preset = TIME_PRESETS[time];
    return new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(preset.sky.top) },
        midColor: { value: new THREE.Color(preset.sky.mid) },
        horizonColor: { value: new THREE.Color(preset.sky.horizon) },
        sunColor: { value: new THREE.Color(preset.sky.sun) },
        sunDirection: {
          value: new THREE.Vector3(...preset.sky.sunDirection).normalize(),
        },
        night: { value: preset.sky.night },
        gray: { value: WEATHER_PRESETS[weather].gray },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        uniform float night;
        uniform float gray;
        varying vec3 vWorldPosition;

        float hash(vec3 p) {
          return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
        }

        void main() {
          vec3 dir = normalize(vWorldPosition);
          float h = clamp(dir.y, -1.0, 1.0);
          vec3 sky = mix(horizonColor, midColor, smoothstep(-0.02, 0.3, h));
          sky = mix(sky, topColor, smoothstep(0.24, 0.82, h));

          float sun = max(dot(dir, normalize(sunDirection)), 0.0);
          sky += sunColor * pow(sun, 320.0) * (1.0 + night * 1.2);
          sky += sunColor * pow(sun, 9.0) * (0.16 - night * 0.1);

          // 地平線の霞
          sky = mix(sky, vec3(1.0, 0.94, 0.85), smoothstep(0.12, -0.06, h) * 0.35 * (1.0 - night));

          // 雨・雪のときは空を灰色に寄せる
          vec3 overcast = mix(vec3(0.56, 0.61, 0.67), vec3(0.05, 0.07, 0.1), night);
          sky = mix(sky, overcast, gray);

          // 夜の星
          if (night > 0.5) {
            vec3 cell = floor(dir * 320.0);
            float rnd = hash(cell);
            float star = smoothstep(0.9962, 1.0, rnd) * smoothstep(0.03, 0.26, h);
            float twinkle = 0.7 + 0.3 * sin(hash(cell + 3.1) * 40.0);
            sky += vec3(0.86, 0.92, 1.0) * star * 1.5 * twinkle * (1.0 - gray);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
  }, [time, weather]);

  return (
    <mesh material={material}>
      <sphereGeometry args={[130, 40, 20]} />
    </mesh>
  );
}

function PathStones({ wet = false }: { wet?: boolean }) {
  const stones = useMemo(() => {
    const items: Array<{ x: number; z: number; w: number; d: number; rot: number; shade: string }> = [];
    for (let index = 0; index < 12; index += 1) {
      const z = WORLD_LAYOUT.path.from - 0.6 - index * 1.22;
      items.push({
        x: (index % 2 === 0 ? -1 : 1) * 0.16,
        z,
        w: 1.5 + (index % 3) * 0.12,
        d: 1.0,
        rot: (index % 4) * 0.03,
        shade: index % 3 === 0 ? "#d8ccb6" : index % 3 === 1 ? "#cfc2a9" : "#c6b89f",
      });
    }
    return items;
  }, []);

  return (
    <group>
      {stones.map((stone, index) => (
        <mesh
          key={index}
          rotation-y={stone.rot}
          position={[stone.x, 0.03, stone.z]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[stone.w, 0.06, stone.d]} />
          <meshStandardMaterial
            color={wet ? "#a9a294" : stone.shade}
            roughness={wet ? 0.4 : 0.98}
          />
        </mesh>
      ))}
    </group>
  );
}


/** 地面の色むら。単調な緑をこわす。 */
function GroundPatches({ snow = false }: { snow?: boolean }) {
  const texture = useMemo(() => patchTexture(), []);
  const patches = useMemo(
    () =>
      Array.from({ length: 16 }, (_, index) => {
        const angle = index * 2.39996;
        const radius = 4 + (((index * 17) % 100) / 100) * 21;
        return {
          x: Math.cos(angle) * radius,
          z: Math.sin(angle) * radius * 0.9 + 2,
          size: 4 + (((index * 29) % 100) / 100) * 9,
          color: snow
            ? index % 3 === 0
              ? "#e2eaef"
              : index % 3 === 1
                ? "#f2f6f9"
                : "#e8eff4"
            : index % 3 === 0
              ? "#6d8d55"
              : index % 3 === 1
                ? "#8dab70"
                : "#78985f",
          rot: index * 0.7,
        };
      }),
    [snow],
  );

  return (
    <group>
      {patches.map((patch, index) => (
        <mesh
          key={index}
          rotation-x={-Math.PI / 2}
          rotation-z={patch.rot}
          position={[patch.x, 0.008, patch.z]}
        >
          <planeGeometry args={[patch.size, patch.size]} />
          <meshBasicMaterial
            map={texture}
            color={patch.color}
            transparent
            opacity={0.55}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/** インスタンス化した草。1枚の三角形を数千本ばらまく。 */
function GrassField({
  count = 2400,
  palette = ["#6f8f57", "#7d9b62", "#87a76b", "#5f7d48", "#93b077"],
  radius = 24,
  centerZ = 2.4,
  skipHome = true,
  snow = false,
}: {
  count?: number;
  palette?: string[];
  radius?: number;
  centerZ?: number;
  skipHome?: boolean;
  snow?: boolean;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const blade = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const width = 0.06;
    const height = 0.46;
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array([-width, 0, 0, width, 0, 0, 0, height, 0.03]),
        3,
      ),
    );
    geometry.computeVertexNormals();
    return geometry;
  }, []);

  const blades = useMemo(() => {
    const items: Array<{ x: number; z: number; scale: number; rot: number; tilt: number; color: string }> = [];
    const colors = snow ? ["#eef3f7", "#e6edf2", "#f4f8fb"] : palette;
    for (let index = 0; index < count; index += 1) {
      const angle = index * 2.39996;
      const distance = 3 + Math.pow(index / count, 0.62) * radius;
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance * 0.92 + centerZ;

      // 家の中と通路には生やさない
      if (skipHome && Math.abs(x) < 4.4 && z > -9.6 && z < -2.4) continue;
      if (skipHome && Math.abs(x) < 1.15 && z > -3.2 && z < 11.8) continue;

      items.push({
        x,
        z,
        scale: 0.6 + ((index * 37) % 100) / 100 * 0.9,
        rot: ((index * 53) % 360) * (Math.PI / 180),
        tilt: (((index * 29) % 100) / 100 - 0.5) * 0.35,
        color: colors[index % colors.length],
      });
    }
    return items;
  }, [count, palette, radius, centerZ, skipHome, snow]);

  useLayoutEffect(() => {
    const instance = mesh.current;
    if (!instance) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    blades.forEach((item, index) => {
      dummy.position.set(item.x, 0.01, item.z);
      dummy.rotation.set(item.tilt, item.rot, item.tilt * 0.6);
      dummy.scale.set(1, item.scale, 1);
      dummy.updateMatrix();
      instance.setMatrixAt(index, dummy.matrix);
      instance.setColorAt(index, color.set(item.color));
    });
    instance.instanceMatrix.needsUpdate = true;
    if (instance.instanceColor) instance.instanceColor.needsUpdate = true;
    instance.count = blades.length;
  }, [blades]);

  return (
    <instancedMesh ref={mesh} args={[blade, undefined, blades.length]} frustumCulled={false}>
      <meshStandardMaterial
        side={THREE.DoubleSide}
        roughness={1}
        color={snow ? "#ffffff" : undefined}
      />
    </instancedMesh>
  );
}

/** 家のまわりの小さな草むら（形のあるクランプ）。 */
function GrassClumps({ snow = false }: { snow?: boolean }) {
  const clumps = useMemo(
    () => [
      [-4.8, -2.1, 1.1],
      [4.9, -2.3, 0.9],
      [-6.2, 1.6, 1.2],
      [5.6, 2.6, 1.0],
      [-2.6, 12.2, 0.8],
      [2.8, 12.3, 0.9],
      [-9.4, 12.1, 1.1],
      [9.6, 12.0, 1.0],
      [-10.6, 2.2, 0.9],
      [10.8, 6.4, 1.1],
      [-1.9, 13.4, 0.7],
      [1.7, 13.6, 0.8],
    ] as const,
    [],
  );

  return (
    <group>
      {clumps.map(([x, z, scale], index) => (
        <group key={index} position={[x, 0, z]} scale={scale}>
          {Array.from({ length: 7 }, (_, blade) => {
            const angle = (blade / 7) * Math.PI * 2 + index;
            return (
              <mesh
                key={blade}
                position={[Math.cos(angle) * 0.12, 0.16, Math.sin(angle) * 0.12]}
                rotation={[Math.cos(angle) * 0.22, angle, Math.sin(angle) * 0.22]}
              >
                <coneGeometry args={[0.05, 0.42, 3]} />
                <meshStandardMaterial
                  color={snow ? (blade % 2 === 0 ? "#eef3f7" : "#f6fafc") : blade % 2 === 0 ? "#6c8a52" : "#7d9b62"}
                  roughness={1}
                />
              </mesh>
            );
          })}
        </group>
      ))}
    </group>
  );
}

/** 雨粒の跳ね返り。カメラの周りの地面に小さな輪を広げる。 */
function RainSplashes({ count = 44, intensity = 0.6 }: { count?: number; intensity?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const { camera } = useThree();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: 0,
        z: 0,
        life: Math.random(),
        duration: 0.35 + Math.random() * 0.3,
      })),
    [count],
  );

  useFrame((_, delta) => {
    const instance = mesh.current;
    if (!instance) return;
    const dt = Math.min(delta, 0.05);

    particles.forEach((particle, index) => {
      particle.life += dt / particle.duration;
      if (particle.life >= 1) {
        particle.life = 0;
        particle.x = camera.position.x + (Math.random() - 0.5) * 20;
        particle.z = camera.position.z + (Math.random() - 0.5) * 20;
        particle.duration = 0.35 + Math.random() * 0.35;
      }
      const progress = particle.life;
      const size = (0.035 + progress * 0.1) * (0.6 + intensity * 0.7);
      dummy.position.set(particle.x, 0.032, particle.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(size, size, 1);
      dummy.updateMatrix();
      instance.setMatrixAt(index, dummy.matrix);
    });

    instance.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <ringGeometry args={[0.7, 1, 9]} />
      <meshBasicMaterial
        color="#e7f2f8"
        transparent
        opacity={0.16 + intensity * 0.22}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

/** 雪の吹き溜まり。いくつかの塊を重ねて、もっこりした形にする。 */
function Snowdrifts() {
  const drifts = useMemo(
    () =>
      [
        [-4.9, 11.7, 1.25, 0.15],
        [4.4, 11.9, 1.05, -0.2],
        [-9.2, 12.0, 1.4, 0.1],
        [9.6, 11.8, 1.3, -0.1],
        [-7.2, 4.2, 0.95, 0.4],
        [7.0, 5.4, 1.0, -0.35],
        [-10.8, 2.4, 1.35, 0.2],
        [11.2, 3.2, 1.2, -0.15],
        [1.8, 12.4, 0.9, 0.05],
        [-3.2, -2.7, 0.85, 0.3],
        [3.0, -2.8, 0.8, -0.3],
      ] as const,
    [],
  );

  const blobs = [
    [0, 0.34, 0, 1.0, 0.5, 0.78],
    [0.52, 0.22, 0.08, 0.62, 0.3, 0.52],
    [-0.48, 0.25, -0.1, 0.66, 0.32, 0.55],
    [0.1, 0.44, -0.18, 0.5, 0.26, 0.42],
    [0.34, 0.3, -0.24, 0.42, 0.22, 0.36],
  ] as const;

  return (
    <group>
      {drifts.map(([x, z, scale, rot], index) => (
        <group key={index} position={[x, 0, z]} rotation-y={rot}>
          {blobs.map(([bx, by, bz, sx, sy, sz], blobIndex) => (
            <mesh
              key={blobIndex}
              position={[bx * scale, by * scale, bz * scale]}
              scale={[sx * scale, sy * scale, sz * scale]}
              castShadow
              receiveShadow
            >
              <icosahedronGeometry args={[1, 1]} />
              <meshStandardMaterial
                color={blobIndex === 0 ? "#f7fbfd" : blobIndex % 2 === 0 ? "#e9f1f6" : "#eff5f9"}
                roughness={1}
                flatShading
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** 雪につく足あと。プレイヤーが歩いた場所へ薄い跡を落とす。 */
export function Footprints({ active }: { active: boolean }) {
  const prints = useFootprints((state) => state.prints);
  const clear = useFootprints((state) => state.clear);
  const mesh = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!active) clear();
  }, [active, clear]);

  useLayoutEffect(() => {
    const instance = mesh.current;
    if (!instance) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const light = new THREE.Color("#dfe8ee");
    const dark = new THREE.Color("#5d6a76");
    prints.forEach((print, index) => {
      dummy.position.set(print.x, 0.028, print.z);
      dummy.rotation.set(-Math.PI / 2, 0, print.rot);
      const growth = Math.min(print.strength / 3, 1);
      dummy.scale.set(0.085 + growth * 0.035, 0.13 + growth * 0.05, 1);
      dummy.updateMatrix();
      instance.setMatrixAt(index, dummy.matrix);
      instance.setColorAt(index, color.copy(light).lerp(dark, Math.min(0.25 + print.strength * 0.25, 1)));
    });
    instance.count = prints.length;
    instance.instanceMatrix.needsUpdate = true;
    if (instance.instanceColor) instance.instanceColor.needsUpdate = true;
  }, [prints]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 90]} frustumCulled={false}>
      <circleGeometry args={[1, 10]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} />
    </instancedMesh>
  );
}

/** 雨の日の水たまり。水面のテクスチャをゆっくり流す。 */
function Puddles({ intensity = 0.6 }: { intensity?: number }) {
  const texture = useMemo(() => waterTexture(), []);
  const ripples = useRef<THREE.Group>(null);

  useFrame(({ clock }, delta) => {
    texture.offset.x = (texture.offset.x + delta * 0.02) % 1;
    texture.offset.y = (texture.offset.y + delta * 0.012) % 1;

    ripples.current?.children.forEach((child, index) => {
      const mesh = child as THREE.Mesh;
      const base = (mesh.userData.base as number) ?? 1;
      const phase = (clock.elapsedTime * (0.3 + intensity * 0.5) + index * 0.37) % 1;
      mesh.scale.setScalar(base * (0.18 + phase * 0.82));
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.opacity = (0.12 + intensity * 0.24) * (1 - phase);
    });
  });

  const puddles = useMemo(
    () =>
      [
        [-3.4, 4.6, 1.15, 0.7],
        [2.9, 6.5, 1.4, 0.8],
        [-6.6, 8.6, 0.9, 0.55],
        [5.6, 3.6, 1.2, 0.7],
        [-1.7, 9.7, 0.8, 0.5],
        [7.9, 9.3, 1.0, 0.6],
        [-8.5, 5.4, 0.8, 0.5],
        [1.0, 2.7, 0.7, 0.45],
      ] as const,
    [],
  );

  return (
    <group>
      {puddles.map(([x, z, width, depth], index) => (
        <mesh
          key={index}
          rotation-x={-Math.PI / 2}
          position={[x, 0.022, z]}
          scale={[width, depth, 1]}
        >
          <circleGeometry args={[1, 22]} />
          <meshStandardMaterial
            map={texture}
            color="#9fbccb"
            transparent
            opacity={0.5}
            roughness={0.08}
            metalness={0.25}
          />
        </mesh>
      ))}

      {/* 雨粒の波紋 */}
      <group ref={ripples}>
        {puddles.map(([x, z, width, depth], index) => (
          <mesh
            key={index}
            rotation-x={-Math.PI / 2}
            position={[x, 0.028, z]}
            userData={{ base: Math.min(width, depth) * 0.9 }}
          >
            <ringGeometry args={[0.78, 1, 20]} />
            <meshBasicMaterial
              color="#ffffff"
              transparent
              opacity={0.3}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function Ground({
  areaKey,
  grassCount = 2400,
  weather = "sunny",
  rainIntensity = 0.6,
}: {
  areaKey: string;
  grassCount?: number;
  weather?: Weather;
  rainIntensity?: number;
}) {
  const size = AREA_LAYOUT[areaKey]?.ground ?? WORLD_LAYOUT.ground;
  const isHome = areaKey === "home" || areaKey === "garden";
  const snow = weather === "snow";
  const rain = weather === "rain";
  const grass = useMemo(() => grassTexture(), []);
  const stone = useMemo(() => stoneTexture(), []);

  return (
    <>
      {/* 地平線まで地面をつなぐ敷き（地形の縁を見せない） */}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, areaKey === "discovery_isle" ? -0.24 : -0.05, 0]}
        receiveShadow
      >
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial
          color={
            areaKey === "discovery_isle"
              ? "#9ccbdd"
              : snow
                ? areaKey === "art_town"
                  ? "#eef2f5"
                  : areaKey === "memory_forest"
                    ? "#dbe4e9"
                    : "#eef3f7"
                : rain
                  ? areaKey === "art_town"
                    ? "#b8ad97"
                    : areaKey === "memory_forest"
                      ? "#4d673e"
                      : "#5d7449"
                  : areaKey === "art_town"
                    ? "#cdc0a8"
                    : areaKey === "memory_forest"
                      ? "#577346"
                      : "#7c9a61"
          }
          roughness={1}
        />
      </mesh>

      {areaKey === "discovery_isle" ? null : (
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[size, size]} />
          <meshStandardMaterial
            map={
              isHome ? (snow ? undefined : grass) : areaKey === "art_town" ? (snow ? undefined : stone) : undefined
            }
            color={
              isHome
                ? snow
                  ? "#f4f8fb"
                  : rain
                    ? "#63794c"
                    : "#ffffff"
                : areaKey === "art_town"
                  ? snow
                    ? "#eef2f5"
                    : rain
                      ? "#b8ad97"
                      : "#d8cdb8"
                  : areaKey === "memory_forest"
                    ? snow
                      ? "#dbe4e9"
                      : rain
                        ? "#4d673e"
                        : "#5f7f4e"
                    : snow
                      ? "#e9eef2"
                      : rain
                        ? "#c3b38b"
                        : "#d9c79c"
            }
            roughness={rain ? 0.55 : 1}
          />
        </mesh>
      )}

      {isHome ? (
        <>
          <GroundPatches snow={snow} />
          <PathStones wet={rain} />
          {snow ? null : (
            <>
              <GrassClumps />
              <GrassField count={grassCount} />
            </>
          )}
          {rain ? (
            <>
              <Puddles intensity={rainIntensity} />
              <RainSplashes intensity={rainIntensity} />
            </>
          ) : null}
          {snow ? <Snowdrifts /> : null}
        </>
      ) : null}

      {areaKey === "memory_forest" ? (
        <GrassField
          count={Math.round(grassCount * 0.7)}
          palette={["#4f6b40", "#5b7a49", "#688750", "#45603a"]}
          radius={18}
          centerZ={1}
          skipHome={false}
          snow={snow}
        />
      ) : null}
    </>
  );
}

function GableEnd({ width, height, z }: { width: number; height: number; z: number }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(width / 2, 0);
    shape.lineTo(0, height);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, [width, height]);

  return (
    <mesh geometry={geometry} position={[0, 0, z]}>
      <meshStandardMaterial color="#efe2cd" side={THREE.DoubleSide} roughness={0.95} />
    </mesh>
  );
}

export function House({ snow = false }: { snow?: boolean }) {
  const { house } = WORLD_LAYOUT;
  const plaster = useMemo(() => plasterTexture(), []);
  const wood = useMemo(() => woodTexture(), []);
  const roof = useMemo(() => roofTexture(), []);

  const halfWidth = house.width / 2 + 0.55;
  const roofHeight = 2.2;
  const slopeLength = Math.hypot(halfWidth, roofHeight);
  const slopeAngle = Math.atan2(roofHeight, halfWidth);
  const roofDepth = house.depth + 1.0;

  return (
    <group position={[house.x, 0, house.z]}>
      {/* 壁 */}
      <mesh position={[0, house.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[house.width, house.height, house.depth]} />
        <meshStandardMaterial map={plaster} color="#ffffff" roughness={0.95} />
      </mesh>

      {/* 基礎と帯 */}
      <mesh position={[0, 0.09, 0]} receiveShadow>
        <boxGeometry args={[house.width + 0.14, 0.18, house.depth + 0.14]} />
        <meshStandardMaterial color="#c9b9a1" roughness={1} />
      </mesh>
      {[house.height - 0.12].map((y) => (
        <mesh key="band" position={[0, y, 0]}>
          <boxGeometry args={[house.width + 0.06, 0.12, house.depth + 0.06]} />
          <meshStandardMaterial color="#e0d2bc" roughness={1} />
        </mesh>
      ))}

      {/* 屋根（切妻） */}
      <group position={[0, house.height, 0]}>
        <group position={[-halfWidth / 2, roofHeight / 2, 0]} rotation-z={slopeAngle}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[slopeLength, 0.16, roofDepth]} />
            <meshStandardMaterial map={roof} color="#ffffff" roughness={0.9} />
          </mesh>
          {snow ? (
            <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
              <boxGeometry args={[slopeLength * 0.99, 0.08, roofDepth * 0.99]} />
              <meshStandardMaterial color="#eef3f7" roughness={1} />
            </mesh>
          ) : null}
        </group>
        <group position={[halfWidth / 2, roofHeight / 2, 0]} rotation-z={-slopeAngle}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[slopeLength, 0.16, roofDepth]} />
            <meshStandardMaterial map={roof} color="#ffffff" roughness={0.9} />
          </mesh>
          {snow ? (
            <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
              <boxGeometry args={[slopeLength * 0.99, 0.08, roofDepth * 0.99]} />
              <meshStandardMaterial color="#eef3f7" roughness={1} />
            </mesh>
          ) : null}
        </group>
        <mesh position={[0, roofHeight + 0.02, 0]} rotation-x={0} castShadow>
          <boxGeometry args={[0.26, 0.16, roofDepth]} />
          <meshStandardMaterial color="#7d3c2c" roughness={0.85} />
        </mesh>
        <GableEnd width={house.width} height={roofHeight} z={house.depth / 2 - 0.01} />
        <GableEnd width={house.width} height={roofHeight} z={-house.depth / 2 + 0.01} />

        {/* 煙突 */}
        <mesh position={[house.width / 2 - 1.1, roofHeight * 0.72, -1.2]} castShadow>
          <boxGeometry args={[0.62, 1.7, 0.62]} />
          <meshStandardMaterial color="#b98a6e" roughness={0.95} />
        </mesh>
        <mesh position={[house.width / 2 - 1.1, roofHeight * 0.72 + 0.9, -1.2]}>
          <boxGeometry args={[0.78, 0.12, 0.78]} />
          <meshStandardMaterial color="#8f6a52" roughness={1} />
        </mesh>

        {/* 屋根裏の丸窓 */}
        <mesh position={[0, 0.85, house.depth / 2 + 0.02]}>
          <circleGeometry args={[0.34, 20]} />
          <meshStandardMaterial color="#9fc6d8" emissive="#ffe9c0" emissiveIntensity={0.35} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.85, house.depth / 2 + 0.06]}>
          <torusGeometry args={[0.34, 0.05, 8, 20]} />
          <meshStandardMaterial color="#f6ecd9" roughness={0.8} />
        </mesh>
      </group>

      {/* ドア */}
      <group position={[0, 0, house.depth / 2]}>
        <mesh position={[0, 1.08, 0.03]}>
          <boxGeometry args={[1.42, 2.28, 0.08]} />
          <meshStandardMaterial color="#f6ecd9" roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.05, 0.08]} castShadow>
          <boxGeometry args={[1.18, 2.1, 0.08]} />
          <meshStandardMaterial map={wood} color="#8a6a4f" roughness={0.7} />
        </mesh>
        {[1.45, 0.62].map((y) => (
          <mesh key={y} position={[0, y, 0.13]}>
            <boxGeometry args={[0.92, 0.06, 0.02]} />
            <meshStandardMaterial color="#6d4f39" roughness={0.8} />
          </mesh>
        ))}
        <mesh position={[0.4, 1.02, 0.14]}>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color="#d8b25c" metalness={0.6} roughness={0.35} />
        </mesh>
        {/* ポーチの屋根と灯り */}
        <mesh position={[0, 2.52, 0.42]} rotation-x={-0.12} castShadow>
          <boxGeometry args={[1.9, 0.1, 1.0]} />
          <meshStandardMaterial map={roof} color="#ffffff" roughness={0.9} />
        </mesh>
        {[-0.72, 0.72].map((x) => (
          <mesh key={x} position={[x, 2.3, 0.34]} rotation-x={0.5}>
            <boxGeometry args={[0.06, 0.5, 0.06]} />
            <meshStandardMaterial color="#7d3c2c" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[0.86, 1.95, 0.12]}>
          <sphereGeometry args={[0.13, 12, 10]} />
          <meshStandardMaterial color="#ffe6b0" emissive="#ffd28a" emissiveIntensity={0.9} />
        </mesh>
        <pointLight position={[0.86, 1.95, 0.3]} intensity={4} distance={4} decay={2} color="#ffd9a0" />
        {/* 踏み石 */}
        <mesh position={[0, 0.06, 0.55]} receiveShadow>
          <boxGeometry args={[1.7, 0.12, 0.7]} />
          <meshStandardMaterial color="#c9bba4" roughness={1} />
        </mesh>
      </group>

      {/* 窓（側面） */}
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * (house.width / 2 + 0.03), 1.95, -0.6]}
          rotation-y={(side * Math.PI) / 2}
        >
          <mesh>
            <boxGeometry args={[1.46, 1.26, 0.08]} />
            <meshStandardMaterial color="#f8f0e2" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[1.2, 1.0, 0.05]} />
            <meshStandardMaterial color="#9fc6d8" emissive="#ffe9c0" emissiveIntensity={0.28} roughness={0.18} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0, 0.07]}>
            <boxGeometry args={[0.05, 1.0, 0.02]} />
            <meshStandardMaterial color="#f8f0e2" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.18, 0.07]}>
            <boxGeometry args={[1.2, 0.05, 0.02]} />
            <meshStandardMaterial color="#f8f0e2" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.7, 0.05]}>
            <boxGeometry args={[1.6, 0.1, 0.22]} />
            <meshStandardMaterial color="#efe2cd" roughness={1} />
          </mesh>
        </group>
      ))}

      {/* 背面の窓 */}
      <group position={[0, 2.0, -house.depth / 2 - 0.03]} rotation-y={Math.PI}>
        <mesh>
          <boxGeometry args={[1.3, 1.1, 0.08]} />
          <meshStandardMaterial color="#f8f0e2" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <boxGeometry args={[1.05, 0.85, 0.05]} />
          <meshStandardMaterial color="#9fc6d8" emissive="#ffe9c0" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
      </group>

      <ContactShadow x={0} z={0.6} size={12} opacity={0.35} />
    </group>
  );
}

function TreeCanopy({ snow = false }: { snow?: boolean }) {
  const blobs: Array<[number, number, number, number, string]> = [
    [0, 3.5, 0, 1.65, "#4f7a42"],
    [-1.15, 3.1, 0.35, 1.15, "#5f8c4c"],
    [1.0, 3.2, -0.35, 1.2, "#557f45"],
    [0.15, 4.35, 0.15, 0.95, "#63935a"],
    [-0.5, 3.9, -0.9, 0.85, "#4a7340"],
    [0.75, 3.95, 0.75, 0.8, "#5a8649"],
  ];

  return (
    <group>
      {blobs.map(([x, y, z, radius, color], index) => (
        <group key={index}>
          <mesh position={[x, y, z]} castShadow>
            <sphereGeometry args={[radius, 16, 12]} />
            <meshStandardMaterial color={color} roughness={0.95} flatShading={index % 2 === 0} />
          </mesh>
          {snow ? (
            <mesh position={[x, y + radius * 0.55, z]} scale={[radius * 0.85, radius * 0.4, radius * 0.85]} castShadow>
              <sphereGeometry args={[1, 12, 8]} />
              <meshStandardMaterial color="#eef4f8" roughness={1} flatShading />
            </mesh>
          ) : null}
        </group>
      ))}
    </group>
  );
}

export function Tree({
  x = WORLD_LAYOUT.tree.x,
  z = WORLD_LAYOUT.tree.z,
  scale = 1,
  snow = false,
}: {
  x?: number;
  z?: number;
  scale?: number;
  snow?: boolean;
}) {
  const bark = useMemo(() => woodTexture(), []);
  const canopy = useRef<THREE.Group>(null);
  const phase = useMemo(() => Math.random() * Math.PI * 2, []);

  useFrame(({ clock }) => {
    if (!canopy.current) return;
    const time = clock.elapsedTime;
    canopy.current.rotation.z = Math.sin(time * 0.85 + phase) * 0.016;
    canopy.current.rotation.x = Math.cos(time * 0.65 + phase) * 0.011;
  });
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.42, 3.0, 10]} />
        <meshStandardMaterial map={bark} color="#8a6a4f" roughness={0.95} />
      </mesh>
      {/* 枝 */}
      <mesh position={[-0.5, 2.5, 0.1]} rotation-z={0.7} castShadow>
        <cylinderGeometry args={[0.09, 0.15, 1.3, 6]} />
        <meshStandardMaterial color="#7a5a3f" roughness={0.95} />
      </mesh>
      <mesh position={[0.5, 2.6, -0.15]} rotation-z={-0.65} castShadow>
        <cylinderGeometry args={[0.08, 0.14, 1.2, 6]} />
        <meshStandardMaterial color="#7a5a3f" roughness={0.95} />
      </mesh>
      {/* 根 */}
      {[0, 2.1, 4.2].map((angle) => (
        <mesh key={angle} position={[Math.cos(angle) * 0.4, 0.08, Math.sin(angle) * 0.4]} rotation-y={angle}>
          <coneGeometry args={[0.16, 0.42, 5]} />
          <meshStandardMaterial color="#6d4f39" roughness={1} />
        </mesh>
      ))}
      <group ref={canopy}>
        <TreeCanopy snow={snow} />
      </group>
      <ContactShadow x={0} z={0.4} size={5.5} opacity={0.4} />
    </group>
  );
}

export function Fence() {
  const { fence } = WORLD_LAYOUT;
  const wood = useMemo(() => woodTexture(), []);
  const posts = Array.from({ length: 12 }, (_, index) => fence.xMin + (index * (fence.xMax - fence.xMin)) / 11);

  return (
    <group>
      {posts.map((x) => (
        <group key={x} position={[x, 0, fence.z]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[0.13, 0.95, 0.13]} />
            <meshStandardMaterial map={wood} color="#d8c9ae" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.98, 0]}>
            <coneGeometry args={[0.12, 0.16, 4]} />
            <meshStandardMaterial color="#c8b795" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {[0.35, 0.72].map((y) => (
        <mesh key={y} position={[0, y, fence.z]}>
          <boxGeometry args={[fence.xMax - fence.xMin, 0.075, 0.06]} />
          <meshStandardMaterial map={wood} color="#d8c9ae" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Bench({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  const wood = useMemo(() => woodTexture(), []);
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 0.44, 0]} castShadow>
        <boxGeometry args={[1.8, 0.08, 0.5]} />
        <meshStandardMaterial map={wood} color="#a8886a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.8, -0.21]} castShadow>
        <boxGeometry args={[1.8, 0.42, 0.06]} />
        <meshStandardMaterial map={wood} color="#a8886a" roughness={0.85} />
      </mesh>
      {[-0.72, 0.72].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[0.08, 0.44, 0.44]} />
            <meshStandardMaterial color="#6d4f39" roughness={0.9} />
          </mesh>
        </group>
      ))}
      <ContactShadow z={0} size={2.6} opacity={0.32} />
    </group>
  );
}

function Planter({ position }: { position: [number, number, number] }) {
  const wood = useMemo(() => woodTexture(), []);
  return (
    <group position={position}>
      <mesh position={[0, 0.24, 0]} castShadow>
        <boxGeometry args={[0.9, 0.48, 0.6]} />
        <meshStandardMaterial map={wood} color="#9a7857" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.49, 0]}>
        <boxGeometry args={[0.8, 0.05, 0.5]} />
        <meshStandardMaterial color="#4f3a2a" roughness={1} />
      </mesh>
      {[-0.2, 0.05, 0.24].map((x, index) => (
        <group key={x} position={[x, 0.52, (index % 2 === 0 ? -0.1 : 0.12)]}>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.015, 0.02, 0.32, 4]} />
            <meshStandardMaterial color="#5f7d43" roughness={1} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <sphereGeometry args={[0.12, 8, 6]} />
            <meshStandardMaterial color={index % 2 === 0 ? "#6f9c58" : "#7fae63"} roughness={1} />
          </mesh>
          <mesh position={[0.02, 0.44, 0]}>
            <sphereGeometry args={[0.055, 8, 6]} />
            <meshStandardMaterial color={index % 2 === 0 ? "#e7a0b4" : "#f0c86a"} roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Easel({ position, rotationY = 0, color = "#f6efe3" }: { position: [number, number, number]; rotationY?: number; color?: string }) {
  const wood = useMemo(() => woodTexture(), []);
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 0.72, 0]} rotation-x={0.12} castShadow>
        <boxGeometry args={[1.1, 0.8, 0.05]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.12, -0.02]} rotation-x={0.12} castShadow>
        <boxGeometry args={[1.18, 0.06, 0.08]} />
        <meshStandardMaterial map={wood} color="#8a6a4f" roughness={0.9} />
      </mesh>
      {[-0.45, 0.45].map((x) => (
        <mesh key={x} position={[x, 0.55, 0.08]} rotation-z={x > 0 ? -0.12 : 0.12}>
          <boxGeometry args={[0.06, 1.2, 0.06]} />
          <meshStandardMaterial map={wood} color="#8a6a4f" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, -0.35]} rotation-x={-0.35}>
        <boxGeometry args={[0.06, 1.15, 0.06]} />
        <meshStandardMaterial map={wood} color="#8a6a4f" roughness={0.9} />
      </mesh>
      <ContactShadow size={1.8} opacity={0.3} />
    </group>
  );
}

function StringLights({ from, to, height, count = 9 }: { from: [number, number]; to: [number, number]; height: number; count?: number }) {
  const bulbs = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => {
        const t = (index + 1) / (count + 1);
        const x = from[0] + (to[0] - from[0]) * t;
        const z = from[1] + (to[1] - from[1]) * t;
        const sag = Math.sin(Math.PI * t) * 0.5;
        return { x, y: height - sag, z };
      }),
    [from, to, height, count],
  );

  return (
    <group>
      {bulbs.map((bulb, index) => (
        <mesh key={index} position={[bulb.x, bulb.y, bulb.z]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshStandardMaterial color="#ffe6b0" emissive="#ffd28a" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function ArtTown() {
  const plaster = useMemo(() => plasterTexture(), []);
  const stone = useMemo(() => stoneTexture(), []);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.013, 3.5]}>
        <planeGeometry args={[7, 18]} />
        <meshStandardMaterial map={stone} color="#e3d9c8" roughness={1} />
      </mesh>

      {[
        { x: 0, z: -6.3, width: 17, depth: 0.5 },
        { x: -8.5, z: -1, width: 0.5, depth: 11 },
        { x: 8.5, z: -1, width: 0.5, depth: 11 },
      ].map((wall, index) => (
        <group key={index}>
          <mesh position={[wall.x, 2, wall.z]} castShadow receiveShadow>
            <boxGeometry args={[wall.width, 4, wall.depth]} />
            <meshStandardMaterial map={plaster} color="#ffffff" roughness={0.95} />
          </mesh>
          <mesh position={[wall.x, 0.22, wall.z]}>
            <boxGeometry args={[wall.width + 0.1, 0.44, wall.depth + 0.1]} />
            <meshStandardMaterial color="#bfae94" roughness={1} />
          </mesh>
          <mesh position={[wall.x, 4.06, wall.z]}>
            <boxGeometry args={[wall.width + 0.16, 0.14, wall.depth + 0.16]} />
            <meshStandardMaterial color="#e6dac6" roughness={1} />
          </mesh>
        </group>
      ))}

      {[
        [-6.5, 6.5],
        [6.5, 6.5],
        [-6.5, 2.5],
        [6.5, 2.5],
      ].map(([x, z], index) => (
        <group key={index} position={[x, 0, z]}>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.09, 0.13, 2.8, 8]} />
            <meshStandardMaterial color="#4d3a2a" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.86, 0]}>
            <sphereGeometry args={[0.2, 10, 8]} />
            <meshStandardMaterial color="#ffe6b0" emissive="#ffd28a" emissiveIntensity={0.8} />
          </mesh>
          <ContactShadow size={1.2} opacity={0.35} />
        </group>
      ))}

      <StringLights from={[-6.5, 6.5]} to={[6.5, 6.5]} height={3.3} count={13} />
      <StringLights from={[-6.5, 2.5]} to={[6.5, 2.5]} height={3.3} count={13} />

      <Easel position={[-5.2, 0, 4.2]} rotationY={0.5} />
      <Easel position={[5.4, 0, 4.8]} rotationY={-0.55} color="#f2e7d4" />
      <Bench position={[0, 0, 2.2]} rotationY={Math.PI} />
      <Planter position={[-3.4, 0, 6.8]} />
      <Planter position={[3.4, 0, 6.8]} />
    </group>
  );
}

function Mushroom({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.05, 0.07, 0.24, 6]} />
        <meshStandardMaterial color="#f0e6d2" roughness={1} />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <sphereGeometry args={[0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#c9563f" roughness={0.85} />
      </mesh>
    </group>
  );
}

function Fireflies({ count = 14 }: { count?: number }) {
  const group = useRef<THREE.Group>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 14,
        z: (Math.random() - 0.5) * 10 + 1,
        y: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.6,
      })),
    [count],
  );

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    group.current?.children.forEach((child, index) => {
      const seed = seeds[index];
      if (!seed) return;
      child.position.y = seed.y + Math.sin(time * seed.speed + seed.phase) * 0.25;
      const material = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      material.emissiveIntensity = 0.8 + Math.sin(time * 1.6 + seed.phase) * 0.6;
    });
  });

  return (
    <group ref={group}>
      {seeds.map((seed, index) => (
        <mesh key={index} position={[seed.x, seed.y, seed.z]}>
          <sphereGeometry args={[0.05, 6, 6]} />
          <meshStandardMaterial color="#fdf0a8" emissive="#ffe066" emissiveIntensity={1} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function MemoryForest() {
  return (
    <group>
      <Tree x={-4} z={0} scale={1.05} />
      <Tree x={0} z={-1.2} scale={1.15} />
      <Tree x={4} z={0} scale={1.0} />
      <Tree x={-7.5} z={-4} scale={0.8} />
      <Tree x={7.5} z={-4} scale={0.85} />

      {[
        [-2.2, 0, 1.4, 1],
        [-1.6, 0, 2.2, 0.8],
        [2.4, 0, 1.2, 1.1],
        [3.1, 0, 2.4, 0.7],
        [-5.2, 0, 2.6, 0.9],
        [5.6, 0, 2.2, 0.85],
      ].map(([x, , z, scale], index) => (
        <Mushroom key={index} position={[x, 0, z]} scale={scale} />
      ))}

      {[
        [-2, 3.2],
        [1.5, 4],
        [-5, 5],
        [5, 4.4],
      ].map(([x, z], index) => (
        <mesh key={index} rotation-x={-Math.PI / 2} position={[x, 0.012, z]}>
          <circleGeometry args={[1.2 + index * 0.2, 20]} />
          <meshStandardMaterial color="#4d6b40" roughness={1} />
        </mesh>
      ))}

      {/* 丘 */}
      {[
        [-13, -0.5, -10, 8, 3.2, 6],
        [13, -0.6, -11, 9, 3.6, 7],
        [0, -0.9, -18, 16, 4.2, 8],
        [-16, -0.4, 4, 6, 2.4, 5],
        [16, -0.5, 6, 7, 2.8, 6],
        [-9, -0.3, 12, 5, 1.8, 4],
      ].map(([x, y, z, sx, sy, sz], index) => (
        <mesh key={`hill-${index}`} position={[x, y, z]} scale={[sx, sy, sz]} receiveShadow>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial
            color={index % 2 === 0 ? "#6f8d58" : "#78975f"}
            roughness={1}
            flatShading
          />
        </mesh>
      ))}

      {/* 岩 */}
      {[
        [-6.6, 1.8, 1.1],
        [8.4, -1.4, 0.9],
        [-9.4, 6.2, 0.7],
        [6.2, 6.8, 0.8],
      ].map(([x, z, scale], index) => (
        <group key={`rock-${index}`} position={[x, 0, z]} scale={scale}>
          <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.8, 0]} />
            <meshStandardMaterial color={index % 2 === 0 ? "#8d887c" : "#9a9488"} roughness={1} />
          </mesh>
          <mesh position={[0.55, 0.12, 0.35]} scale={0.45} castShadow>
            <dodecahedronGeometry args={[0.8, 0]} />
            <meshStandardMaterial color="#a29c8e" roughness={1} />
          </mesh>
        </group>
      ))}

      {/* シダ */}
      {[
        [-3.2, 3.4],
        [3.6, 3.2],
        [-6.4, -2.4],
        [7.2, 1.6],
        [-1.2, 6.2],
        [2.2, 6.6],
        [-8.6, 4.2],
        [8.8, 4.6],
      ].map(([x, z], index) => (
        <group key={`fern-${index}`} position={[x, 0, z]}>
          {Array.from({ length: 6 }, (_, blade) => {
            const angle = (blade / 6) * Math.PI * 2 + index;
            return (
              <mesh
                key={blade}
                position={[Math.cos(angle) * 0.18, 0.16, Math.sin(angle) * 0.18]}
                rotation={[0.5, -angle, 0.4]}
                scale={[0.28, 0.5, 0.1]}
              >
                <coneGeometry args={[0.5, 1, 4]} />
                <meshStandardMaterial color={index % 2 === 0 ? "#4f7a42" : "#5b8a4a"} roughness={1} />
              </mesh>
            );
          })}
        </group>
      ))}

      <Fireflies />
    </group>
  );
}

function Palm({ position, rotationY = 0, scale = 1 }: { position: [number, number, number]; rotationY?: number; scale?: number }) {
  return (
    <group position={position} rotation-y={rotationY} scale={scale}>
      <mesh position={[0, 1.55, 0]} rotation-z={0.1} castShadow>
        <cylinderGeometry args={[0.13, 0.24, 3.1, 8]} />
        <meshStandardMaterial color="#8a6a4f" roughness={0.95} />
      </mesh>
      {Array.from({ length: 7 }, (_, index) => {
        const angle = (index / 7) * Math.PI * 2;
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.75, 3.15 - index * 0.02, Math.sin(angle) * 0.75]}
            rotation={[0.15, -angle, 0.35]}
            scale={[1, 0.18, 0.42]}
            castShadow
          >
            <sphereGeometry args={[0.85, 8, 6]} />
            <meshStandardMaterial color={index % 2 === 0 ? "#4f7a42" : "#5f8c4c"} roughness={0.95} />
          </mesh>
        );
      })}
      <mesh position={[0, 2.95, 0]}>
        <sphereGeometry args={[0.22, 8, 6]} />
        <meshStandardMaterial color="#8a6a4f" roughness={0.9} />
      </mesh>
      <ContactShadow size={3.4} opacity={0.32} />
    </group>
  );
}

function Shell({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation-y={rotation} scale={0.6}>
      <mesh rotation-x={-0.2} scale={[1, 0.5, 1]}>
        <sphereGeometry args={[0.12, 8, 6, 0, Math.PI]} />
        <meshStandardMaterial color="#f6e8dc" roughness={0.85} />
      </mesh>
    </group>
  );
}

function Water({ radius = 26, y = -0.08 }: { radius?: number; y?: number }) {
  const texture = useMemo(() => waterTexture(), []);
  useFrame((_, delta) => {
    texture.offset.x = (texture.offset.x + delta * 0.012) % 1;
    texture.offset.y = (texture.offset.y + delta * 0.007) % 1;
  });

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, y, 0]} receiveShadow>
      <circleGeometry args={[radius, 56]} />
      <meshStandardMaterial
        map={texture}
        color="#cfeaf5"
        transparent
        opacity={0.93}
        roughness={0.22}
        metalness={0.18}
      />
    </mesh>
  );
}

function Waterfall({ position }: { position: [number, number, number] }) {
  const texture = useMemo(() => waterfallTexture(), []);
  useFrame((_, delta) => {
    texture.offset.y = (texture.offset.y - delta * 0.55) % 1;
  });

  return (
    <group position={position}>
      <mesh>
        <planeGeometry args={[1.2, 2.3]} />
        <meshStandardMaterial map={texture} transparent opacity={0.96} roughness={0.22} metalness={0.08} color="#eaf7fc" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -1.16, 0.55]}>
        <circleGeometry args={[1.35, 28]} />
        <meshStandardMaterial color="#8ec4dc" roughness={0.2} metalness={0.15} transparent opacity={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -1.14, 0.55]}>
        <ringGeometry args={[1.2, 1.45, 28]} />
        <meshStandardMaterial color="#f2fbfe" transparent opacity={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

/** 滝の飛沫。小さな粒を上向きに散らして、また落とす。 */
function WaterSpray({
  position,
  count = 34,
}: {
  position: [number, number, number];
  count?: number;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => ({
        t: index / count,
        speed: 0.75 + (((index * 37) % 100) / 100) * 0.6,
        angle: index * 2.39996,
        radius: 0.12 + (((index * 29) % 100) / 100) * 0.32,
      })),
    [count],
  );

  useFrame((_, delta) => {
    const instance = mesh.current;
    if (!instance) return;
    particles.forEach((particle, index) => {
      particle.t += delta * particle.speed * 0.85;
      if (particle.t > 1) {
        particle.t -= 1;
        particle.angle += 0.9;
      }
      const progress = particle.t;
      const spread = particle.radius + progress * 0.5;
      const height = Math.sin(progress * Math.PI) * 0.42 + 0.04;
      dummy.position.set(
        Math.cos(particle.angle) * spread,
        height,
        Math.sin(particle.angle) * spread,
      );
      dummy.scale.setScalar(0.016 + (1 - progress) * 0.032);
      dummy.updateMatrix();
      instance.setMatrixAt(index, dummy.matrix);
    });
    instance.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={position}>
      <instancedMesh
        ref={mesh}
        args={[undefined, undefined, count]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 6, 5]} />
        <meshBasicMaterial
          color="#eef9ff"
          transparent
          opacity={0.7}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
      <mesh position={[0, 0.12, 0]} scale={[1.15, 0.32, 1.15]}>
        <sphereGeometry args={[1, 16, 10]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.14} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function DiscoveryIsle() {
  return (
    <group>
      <Water radius={26} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, 0]}>
        <circleGeometry args={[9, 56]} />
        <meshStandardMaterial color="#d9c79c" roughness={1} />
      </mesh>

      {/* 丘 */}
      <mesh position={[0, -0.6, -4]} scale={[6.5, 2.8, 5]} castShadow receiveShadow>
        <sphereGeometry args={[1, 28, 20]} />
        <meshStandardMaterial color="#8a9a6a" roughness={1} flatShading />
      </mesh>
      <mesh position={[-2.6, 0.1, -1.2]} scale={[1.4, 1.1, 1.2]} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#8f8a7c" roughness={1} />
      </mesh>

      {/* 洞窟の入口 */}
      <group>
        <mesh position={[-2.4, 0.85, 0.24]}>
          <circleGeometry args={[0.85, 20]} />
          <meshStandardMaterial color="#1d1a17" roughness={1} />
        </mesh>
        <mesh position={[-3.28, 0.8, 0.3]} scale={[0.5, 1.15, 0.6]} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#9a9488" roughness={1} />
        </mesh>
        <mesh position={[-1.52, 0.8, 0.3]} scale={[0.5, 1.15, 0.6]} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#948e82" roughness={1} />
        </mesh>
        <mesh position={[-2.4, 1.72, 0.34]} scale={[0.95, 0.4, 0.6]} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#a29c8e" roughness={1} />
        </mesh>
      </group>

      {/* 滝 */}
      <Waterfall position={[1.8, 1.35, 0.75]} />
      <WaterSpray position={[1.8, 0.18, 1.32]} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
        <ringGeometry args={[8.6, 9.2, 56]} />
        <meshStandardMaterial color="#f0e2c4" roughness={1} transparent opacity={0.8} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}>
        <ringGeometry args={[9.2, 10.4, 56]} />
        <meshStandardMaterial color="#e8f4f8" roughness={1} transparent opacity={0.4} />
      </mesh>

      {[
        [-7.2, 3.6, 0.6],
        [6.8, 4.6, 0.5],
        [6.4, -2.6, 0.45],
        [-6.6, -3.4, 0.55],
        [1.6, 7.4, 0.4],
        [-2.4, -6.2, 0.45],
      ].map(([x, z, scale], index) => (
        <group key={index} position={[x, 0, z]} scale={scale}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <dodecahedronGeometry args={[0.9, 0]} />
            <meshStandardMaterial color={index % 2 === 0 ? "#9a9488" : "#8d887c"} roughness={1} />
          </mesh>
          <mesh position={[0.5, 0.15, 0.3]} scale={0.5} castShadow>
            <dodecahedronGeometry args={[0.9, 0]} />
            <meshStandardMaterial color="#a8a294" roughness={1} />
          </mesh>
        </group>
      ))}

      {/* 潮だまり */}
      {[
        [-4.2, 6.4, 0.9],
        [3.4, 6.9, 0.7],
        [-6.8, -1.2, 0.6],
      ].map(([x, z, radius], index) => (
        <group key={`pool-${index}`} position={[x, 0, z]}>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
            <circleGeometry args={[radius, 22]} />
            <meshStandardMaterial color="#9fd3e6" roughness={0.25} metalness={0.15} transparent opacity={0.85} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 0]}>
            <ringGeometry args={[radius, radius * 1.18, 22]} />
            <meshStandardMaterial color="#f0e2c4" roughness={1} />
          </mesh>
        </group>
      ))}

      {/* 波打ち際の小石 */}
      {Array.from({ length: 10 }, (_, index) => {
        const angle = (index / 10) * Math.PI * 2 + 0.3;
        return (
          <mesh
            key={`pebble-${index}`}
            position={[Math.cos(angle) * 8.7, 0.06, Math.sin(angle) * 8.7]}
            scale={0.16 + (index % 3) * 0.05}
            castShadow
          >
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={index % 2 === 0 ? "#b7b0a1" : "#c6bfaf"} roughness={1} />
          </mesh>
        );
      })}

      <Palm position={[-5.5, 0, 1.2]} rotationY={0.4} scale={0.95} />
      <Palm position={[5.6, 0, 2.4]} rotationY={-0.6} scale={0.85} />
      <Palm position={[-3.0, 0, 5.2]} rotationY={1.1} scale={0.7} />

      {[
        [-1.6, 1.2, 0.2],
        [-1.2, 1.6, 0.9],
        [1.8, 2.2, -0.3],
        [2.4, 1.4, 0.6],
        [-2.8, 2.8, 1.2],
        [0.6, 3.4, 0.4],
        [3.6, 3.8, -0.8],
        [-0.4, 4.6, 1.4],
      ].map(([x, z, rot], index) => (
        <Shell key={index} position={[x, 0.03, z]} rotation={rot} />
      ))}

      {/* 小さな桟橋 */}
      <group position={[0, 0, 8.6]}>
        {Array.from({ length: 5 }, (_, index) => (
          <mesh key={index} position={[0, 0.06, index * 0.7]} castShadow>
            <boxGeometry args={[1.8, 0.09, 0.6]} />
            <meshStandardMaterial color="#a8886a" roughness={0.9} />
          </mesh>
        ))}
        {[-0.8, 0.8].map((x) => (
          <mesh key={x} position={[x, 0.35, 2.6]}>
            <cylinderGeometry args={[0.07, 0.08, 0.7, 6]} />
            <meshStandardMaterial color="#7a5a3f" roughness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  );
}