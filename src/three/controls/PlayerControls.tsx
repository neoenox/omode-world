import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { WallBox } from "../museumLayout";
import { useExplorationStore } from "@/stores/explorationStore";
import { createFootsteps } from "./footsteps";
import { useFootprints } from "@/stores/footprintStore";
import { playerHandoff } from "./revealHandoff";

const EYE_HEIGHT = 1.65;
const PLAYER_RADIUS = 0.34;
const WALK_SPEED = 4.7;
const RUN_SPEED = 8.4;
const INTERACT_DISTANCE = 2.9;

export interface Interactable {
  id: string;
  title: string;
  x: number;
  z: number;
}

interface PlayerControlsProps {
  colliders: WallBox[];
  interactables: Interactable[];
  /** 開始位置 (x, z)。既定はミュージアムのエントランス */
  spawn?: [number, number];
  /** true の間は移動・視点を停止し、カメラを外部（演出）に委ねる */
  disabled?: boolean;
  /** ポインタロックが使えない環境向けのドラッグ視点 */
  fallback?: boolean;
  onLockFailed?: () => void;
  /** 足音のオン・オフ */
  sound?: boolean;
  /** 雪の日は足あとを残す */
  snow?: boolean;
}

export function blocked(x: number, z: number, colliders: WallBox[]): boolean {
  for (const box of colliders) {
    const halfW = box.width / 2 + PLAYER_RADIUS;
    const halfD = box.depth / 2 + PLAYER_RADIUS;
    if (Math.abs(x - box.x) < halfW && Math.abs(z - box.z) < halfD) return true;
  }
  return false;
}

/** 線分と AABB の交差（壁越しの注視を防ぐ）。 */
function segmentBlocked(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  colliders: WallBox[],
): boolean {
  const dx = x1 - x0;
  const dz = z1 - z0;

  for (const box of colliders) {
    const minX = box.x - box.width / 2;
    const maxX = box.x + box.width / 2;
    const minZ = box.z - box.depth / 2;
    const maxZ = box.z + box.depth / 2;

    let tMin = 0;
    let tMax = 1;
    let hit = true;

    for (const [origin, direction, low, high] of [
      [x0, dx, minX, maxX],
      [z0, dz, minZ, maxZ],
    ] as const) {
      if (Math.abs(direction) < 1e-8) {
        if (origin < low || origin > high) {
          hit = false;
          break;
        }
        continue;
      }
      let t1 = (low - origin) / direction;
      let t2 = (high - origin) / direction;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) {
        hit = false;
        break;
      }
    }

    if (hit) return true;
  }

  return false;
}

export function PlayerControls({
  colliders,
  interactables,
  spawn = [0, 2.6],
  disabled = false,
  fallback = false,
  onLockFailed,
  sound = true,
  snow = false,
}: PlayerControlsProps) {
  const { camera, gl } = useThree();
  const setFocused = useExplorationStore((state) => state.setFocused);
  const openDetail = useExplorationStore((state) => state.openDetail);
  const setLocked = useExplorationStore((state) => state.setLocked);
  const detailId = useExplorationStore((state) => state.detailId);

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const yaw = useRef(0);
  const pitch = useRef(0);
  const keys = useRef(new Set<string>());
  const velocity = useRef(new THREE.Vector3());
  const position = useRef(new THREE.Vector3(spawn[0], EYE_HEIGHT, spawn[1]));
  const focusRef = useRef<string | null>(null);
  const focusTimer = useRef(0);
  const frameCount = useRef(0);
  const dragDistance = useRef(0);
  const baseFov = useRef<number | null>(null);
  const bobPhase = useRef(0);
  const stepDistance = useRef(0);
  const printDistance = useRef(0);
  const footsteps = useMemo(() => createFootsteps(), []);
  const addPrint = useFootprints((state) => state.add);
  const printSide = useRef(1);
  const reduceMotion = useRef(
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  useEffect(() => {
    footsteps.setEnabled(sound);
  }, [footsteps, sound]);

  useEffect(() => () => footsteps.dispose(), [footsteps]);

  // 開発時の動作確認用（本番ビルドには含まれない）
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const target = window as unknown as Record<string, unknown>;
    target.__museumDebug = {
      position: () => position.current.toArray(),
      keys: () => [...keys.current],
      frames: () => frameCount.current,
      locked: () => document.pointerLockElement === gl.domElement,
      cameraPos: () => camera.position.toArray(),
      teleport: (x: number, z: number) => {
        position.current.set(x, EYE_HEIGHT, z);
        velocity.current.set(0, 0, 0);
      },
      look: (nextYaw: number, nextPitch: number) => {
        yaw.current = nextYaw;
        pitch.current = nextPitch;
      },
    };
    return () => {
      delete target.__museumDebug;
    };
  }, [gl]);

  useEffect(() => {
    camera.rotation.order = "YXZ";
    camera.position.copy(position.current);
    camera.rotation.set(0, 0, 0);
  }, [camera]);


  useEffect(() => {
    if (fallback) setLocked(true);
  }, [fallback, setLocked]);

  useEffect(() => {
    const canvas = gl.domElement;

    const open = (id: string) => {
      // カーソルを戻してから詳細を開く（閉じる・スクロールができるように）
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      keys.current.clear();
      openDetail(id);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (sound) footsteps.ensure();
      keys.current.add(event.code);
      if (event.code === "KeyE" && focusRef.current) {
        open(focusRef.current);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keys.current.delete(event.code);
    };
    const onMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      yaw.current -= event.movementX * 0.0022;
      pitch.current = THREE.MathUtils.clamp(pitch.current - event.movementY * 0.0022, -1.15, 1.15);
    };
    const onClick = () => {
      // 演出中のクリックはスキップ専用。ポインタロックや「見る」を起動しない
      if (disabledRef.current) return;
      if (sound) footsteps.ensure();
      if (fallback) {
        // ドラッグしていないクリックだけを「見る」とみなす
        if (dragDistance.current < 6 && focusRef.current) open(focusRef.current);
        return;
      }
      if (document.pointerLockElement !== canvas) {
        void canvas.requestPointerLock();
        return;
      }
      // ロック中はクリックでも注視中の展示物を開く
      if (focusRef.current) open(focusRef.current);
    };
    const onLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      setLocked(locked || fallback);
      if (!locked) keys.current.clear();
    };
    const onLockError = () => {
      onLockFailed?.();
    };

    // ドラッグ視点（フォールバック時のみ）
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (event: PointerEvent) => {
      if (sound) footsteps.ensure();
      if (!fallback || event.button !== 0) return;
      dragging = true;
      dragDistance.current = 0;
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!fallback || !dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      dragDistance.current += Math.abs(dx) + Math.abs(dy);
      yaw.current -= dx * 0.004;
      pitch.current = THREE.MathUtils.clamp(pitch.current - dy * 0.004, -1.15, 1.15);
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onBlur = () => keys.current.clear();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("pointerlockchange", onLockChange);
    document.addEventListener("pointerlockerror", onLockError);
    canvas.addEventListener("click", onClick);
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("pointerlockerror", onLockError);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      if (!fallback) setLocked(false);
      setFocused(null);
    };
  }, [camera, gl, openDetail, setFocused, setLocked, fallback, onLockFailed, footsteps, sound]);

  useFrame((_, delta) => {
    frameCount.current += 1;

    // 出現演出の終点を引き継ぐ。React のエフェクトではなくフレームで消費するので
    // 演出のカメラ操作と競合しない。古いもの（モード切替等で残留）は捨てる
    if (playerHandoff.pending) {
      playerHandoff.pending = false;
      if (performance.now() - playerHandoff.at < 2000) {
        position.current.set(playerHandoff.x, EYE_HEIGHT, playerHandoff.z);
        velocity.current.set(0, 0, 0);
        yaw.current = playerHandoff.yaw;
        pitch.current = playerHandoff.pitch;
      }
    }

    if (disabled) return;
    const dt = Math.min(delta, 0.05);
    // 詳細を開いている間は操作を止める（背面で動き続けないように）
    if (detailId) {
      velocity.current.set(0, 0, 0);
      keys.current.clear();
      return;
    }
    const pressed = keys.current;

    let forward = 0;
    let strafe = 0;
    if (pressed.has("KeyW") || pressed.has("ArrowUp")) forward += 1;
    if (pressed.has("KeyS") || pressed.has("ArrowDown")) forward -= 1;
    if (pressed.has("KeyD") || pressed.has("ArrowRight")) strafe += 1;
    if (pressed.has("KeyA") || pressed.has("ArrowLeft")) strafe -= 1;

    const sin = Math.sin(yaw.current);
    const cos = Math.cos(yaw.current);
    const direction = new THREE.Vector3(
      -sin * forward + cos * strafe,
      0,
      -cos * forward - sin * strafe,
    );

    const speed = pressed.has("ShiftLeft") || pressed.has("ShiftRight") ? RUN_SPEED : WALK_SPEED;
    if (direction.lengthSq() > 0) direction.normalize().multiplyScalar(speed);

    const smoothing = 1 - Math.exp(-12 * dt);
    velocity.current.x += (direction.x - velocity.current.x) * smoothing;
    velocity.current.z += (direction.z - velocity.current.z) * smoothing;

    const nextX = position.current.x + velocity.current.x * dt;
    if (!blocked(nextX, position.current.z, colliders)) {
      position.current.x = nextX;
    } else {
      velocity.current.x = 0;
    }

    const nextZ = position.current.z + velocity.current.z * dt;
    if (!blocked(position.current.x, nextZ, colliders)) {
      position.current.z = nextZ;
    } else {
      velocity.current.z = 0;
    }

    // 走ると視界がわずかに広がる
    const planarSpeed = Math.hypot(velocity.current.x, velocity.current.z);
    const running = (pressed.has("ShiftLeft") || pressed.has("ShiftRight")) && planarSpeed > 0.6;
    if (camera instanceof THREE.PerspectiveCamera) {
      if (baseFov.current === null) baseFov.current = camera.fov;
      const targetFov =
        (baseFov.current ?? camera.fov) + (running ? 5.5 : planarSpeed > 0.6 ? 1.5 : 0);
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        const fovLerp = 1 - Math.exp(-6 * dt);
        camera.fov += (targetFov - camera.fov) * fovLerp;
        camera.updateProjectionMatrix();
      }
    }

    // 歩幅に合わせた頭の上下（酔いやすいのでごく僅か）
    let bob = 0;
    if (!reduceMotion.current && planarSpeed > 0.5) {
      bobPhase.current += dt * (running ? 9.4 : 6.6);
      bob = Math.sin(bobPhase.current) * (running ? 0.032 : 0.018);
    }

    // 足音
    if (planarSpeed > 0.8) {
      stepDistance.current += planarSpeed * dt;
      const stride = running ? 2.9 : 2.05;
      if (stepDistance.current >= stride) {
        stepDistance.current = 0;
        footsteps.play(running);
      }

      // 足あとは足音より細かく残す
      printDistance.current += planarSpeed * dt;
      const printStride = running ? 1.05 : 0.82;
      if (snow && printDistance.current >= printStride) {
        printDistance.current = 0;
        printSide.current *= -1;
        addPrint({
          x: position.current.x,
          z: position.current.z,
          rot: yaw.current,
          side: printSide.current,
          strength: 1,
        });
      }
    } else {
      stepDistance.current = Math.min(stepDistance.current, 0.6);
      printDistance.current = Math.min(printDistance.current, 0.4);
    }

    camera.position.set(position.current.x, EYE_HEIGHT + bob, position.current.z);
    camera.rotation.set(pitch.current, yaw.current, 0);

    focusTimer.current += dt;
    if (focusTimer.current < 0.1) return;
    focusTimer.current = 0;

    let bestId: string | null = null;
    let bestDistance = INTERACT_DISTANCE;

    for (const item of interactables) {
      const dx = item.x - position.current.x;
      const dz = item.z - position.current.z;
      const distance = Math.hypot(dx, dz);
      if (distance > bestDistance) continue;

      if (distance > 0.001) {
        const facing = (dx * -sin + dz * -cos) / distance;
        if (facing < 0.45) continue;
      }

      if (segmentBlocked(position.current.x, position.current.z, item.x, item.z, colliders)) {
        continue;
      }

      bestId = item.id;
      bestDistance = distance;
    }

    if (bestId !== focusRef.current) {
      focusRef.current = bestId;
      setFocused(bestId);
    }
  });

  return null;
}