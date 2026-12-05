import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { revealEndPosition, type RevealTarget } from "./reveal";
import { useRevealStore } from "@/stores/revealStore";
import { blocked } from "../controls/PlayerControls";
import { writePlayerHandoff } from "../controls/revealHandoff";
import type { WallBox } from "../museumLayout";

const CAMERA_SECONDS = 2.4;
const GROW_AT = 1.0;
const HOLD_SECONDS = 1.9;

function smootherstep(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * 新しく生えた物体へのカメラ誘導。
 * 再生中は PlayerControls / OrbitControls を止め、終わると操作を返す。
 * クリックでスキップできる。
 */
export function RevealSequence({
  target,
  colliders = [],
  handoffPlayer = true,
}: {
  target: RevealTarget;
  colliders?: WallBox[];
  /** 歩行モードでは終点を歩行開始位置として引き継ぐ */
  handoffPlayer?: boolean;
}) {
  const { camera, gl, clock } = useThree();
  const cancelled = useRef(false);
  const startedAt = useRef<number | null>(null);
  const growStarted = useRef(false);
  const fromPos = useRef(new THREE.Vector3());
  const fromQuat = useRef(new THREE.Quaternion());
  const endPos = useRef(new THREE.Vector3());

  // 終点が衝突範囲（柵など）に入るときは距離を縮める。
  // 入ったままだと演出後に移動が毎フレーム拒否されて動けなくなる。
  if (endPos.current.lengthSq() === 0) {
    for (const scale of [1, 0.75, 0.55, 0.4]) {
      const [x, y, z] = revealEndPosition({ ...target, distance: target.distance * scale });
      if (!blocked(x, z, colliders)) {
        endPos.current.set(x, y, z);
        break;
      }
    }
    if (endPos.current.lengthSq() === 0) {
      endPos.current.set(...revealEndPosition(target));
    }
  }
  const lookAt = useRef(new THREE.Vector3(target.x, target.targetY, target.z));
  const finishRef = useRef<() => void>(() => {});
  const scratch = useRef({
    matrix: new THREE.Matrix4(),
    quat: new THREE.Quaternion(),
    up: new THREE.Vector3(0, 1, 0),
  });

  useEffect(() => {
    const skip = () => {
      cancelled.current = true;
    };
    gl.domElement.addEventListener("pointerdown", skip);
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape" || event.code === "Space") cancelled.current = true;
    };
    window.addEventListener("keydown", onKey);
    return () => {
      gl.domElement.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", onKey);
    };
  }, [gl]);

  finishRef.current = () => {
    const store = useRevealStore.getState();
    if (!growStarted.current) {
      store.startGrow(clock.elapsedTime);
    }
    camera.position.copy(endPos.current);
    camera.lookAt(lookAt.current);
    // 歩行モードへの引き継ぎ。カメラの向きと同じ yaw/pitch を計算する
    const dx = lookAt.current.x - endPos.current.x;
    const dy = lookAt.current.y - endPos.current.y;
    const dz = lookAt.current.z - endPos.current.z;
    if (handoffPlayer) {
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz));
      writePlayerHandoff(endPos.current.x, endPos.current.z, yaw, pitch);
    }
    store.clear();
  };

  useFrame(() => {
    if (useRevealStore.getState().spawnId !== target.objectId) return;
    if (startedAt.current === null) {
      startedAt.current = clock.elapsedTime;
      fromPos.current.copy(camera.position);
      fromQuat.current.copy(camera.quaternion);
    }

    const t = clock.elapsedTime - startedAt.current;

    if (!growStarted.current && t >= GROW_AT) {
      growStarted.current = true;
      useRevealStore.getState().startGrow(clock.elapsedTime);
    }

    const total = CAMERA_SECONDS + HOLD_SECONDS;
    if (cancelled.current || t >= total) {
      finishRef.current();
      return;
    }

    const p = smootherstep(Math.min(t / CAMERA_SECONDS, 1));
    camera.position.lerpVectors(fromPos.current, endPos.current, p);
    // 少しだけ弧を描く
    camera.position.y += Math.sin(p * Math.PI) * 0.5;

    // カメラは -Z が前なので、Object3D.lookAt ではなく Matrix4.lookAt(eye, target, up) を使う
    scratch.current.matrix.lookAt(camera.position, lookAt.current, scratch.current.up);
    scratch.current.quat.setFromRotationMatrix(scratch.current.matrix);
    camera.quaternion.slerpQuaternions(fromQuat.current, scratch.current.quat, p);
  });

  return null;
}
