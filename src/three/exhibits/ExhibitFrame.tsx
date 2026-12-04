import { Suspense, useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { SceneSlot } from "@shared/types/api";

const ART_WIDTH = 1.34;
const ART_HEIGHT = 1.04;
const FRAME_BORDER = 0.075;

function makeLabelTexture(title: string, category: string, date: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 500;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#f6efe3";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#d9cbb6";
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    ctx.fillStyle = "#b5714f";
    ctx.font = "600 22px sans-serif";
    ctx.fillText(category, 52, 92);

    ctx.fillStyle = "#211d18";
    // 4行に収まるまでフォントを縮める
    let fontSize = 44;
    let lines: string[] = [];
    for (; fontSize >= 22; fontSize -= 2) {
      ctx.font = `600 ${fontSize}px serif`;
      const built: string[] = [];
      let current = "";
      for (const char of title) {
        const test = current + char;
        if (ctx.measureText(test).width > 520 && current.length > 0) {
          built.push(current);
          current = char;
        } else {
          current = test;
        }
      }
      if (current) built.push(current);
      lines = built;
      if (built.length <= 4) break;
    }
    const lineHeight = fontSize * 1.3;
    lines.slice(0, 4).forEach((line, index) => {
      ctx.fillText(line, 52, 180 + index * lineHeight);
    });

    ctx.fillStyle = "#5c5348";
    ctx.font = "400 24px sans-serif";
    ctx.fillText(date, 52, 438);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function LabelArtwork({ title, category, date }: { title: string; category: string; date: string }) {
  const texture = useMemo(() => makeLabelTexture(title, category, date), [title, category, date]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh>
      <planeGeometry args={[ART_WIDTH, ART_HEIGHT]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

export function ImageArtwork({ url }: { url: string }) {
  const texture = useTexture(url);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
  }, [texture]);

  const image = texture.image as { width?: number; height?: number } | undefined;
  const aspect = image?.width && image?.height ? image.width / image.height : 4 / 3;
  const width = aspect >= 1 ? ART_WIDTH : ART_HEIGHT * aspect;
  const height = aspect >= 1 ? ART_WIDTH / aspect : ART_HEIGHT;

  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

interface ExhibitFrameProps {
  slot: SceneSlot;
  focused: boolean;
  onSelect?: (id: string) => void;
}

export function ExhibitFrame({ slot, focused, onSelect }: ExhibitFrameProps) {
  const exhibit = slot.exhibit;
  if (!exhibit) return null;

  const isPlaque = slot.displayType === "text";
  const width = isPlaque ? 1.15 : ART_WIDTH;
  const height = isPlaque ? 0.72 : ART_HEIGHT;
  const frameWidth = width + FRAME_BORDER * 2;
  const frameHeight = height + FRAME_BORDER * 2;
  const artY = isPlaque ? -0.05 : 0;

  return (
    <group name={`exhibit-${exhibit.id}`} position={[slot.x, slot.y, slot.z]} rotation={[0, slot.rotY, 0]}>
      <group position={[0, 0, 0.12]}>
        <mesh position={[0, 0, -0.035]}>
          <boxGeometry args={[frameWidth, frameHeight, 0.07]} />
          <meshStandardMaterial color="#3a2c21" roughness={0.65} metalness={0.05} />
        </mesh>

        <mesh position={[0, 0, 0.005]}>
          <boxGeometry args={[width + 0.02, height + 0.02, 0.012]} />
          <meshStandardMaterial color="#efe6d6" roughness={0.9} />
        </mesh>

        <group position={[0, artY, 0.014]}>
          <Suspense
            fallback={
              <LabelArtwork
                title={exhibit.title}
                category={exhibit.categoryName}
                date={exhibit.eventDate}
              />
            }
          >
            {exhibit.thumbUrl ? (
              <ImageArtwork url={exhibit.thumbUrl} />
            ) : (
              <LabelArtwork
                title={exhibit.title}
                category={exhibit.categoryName}
                date={exhibit.eventDate}
              />
            )}
          </Suspense>
        </group>

        {/* 展示スポットライト */}
        <pointLight position={[0, 0.7, 0.9]} intensity={1.6} distance={3.2} decay={2} color="#ffe6c2" />

        {focused ? (
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[frameWidth + 0.1, frameHeight + 0.1]} />
            <meshBasicMaterial color="#f0b896" transparent opacity={0.18} toneMapped={false} />
          </mesh>
        ) : null}
      </group>

      {/* 当たり判定用の不可視プレーン */}
      <mesh
        position={[0, 0, 0.12]}
        onPointerDown={(event) => {
          if (!onSelect) return;
          event.stopPropagation();
          onSelect(exhibit.id);
        }}
      >
        <planeGeometry args={[frameWidth, frameHeight]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}