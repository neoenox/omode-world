import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();

/** 端末の性能に応じてテクスチャ解像度を切り替える（描画前に1回呼ぶ）。 */
let baseSize = 256;
export function setTextureQuality(size: number): void {
  baseSize = size;
}
export function textureQuality(): number {
  return baseSize;
}

function makeTexture(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeat: [number, number] = [1, 1],
): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}

function noise(ctx: CanvasRenderingContext2D, size: number, count: number, alpha: number, palette: string[]) {
  for (let index = 0; index < count; index += 1) {
    ctx.fillStyle = palette[index % palette.length];
    ctx.globalAlpha = alpha * (0.4 + Math.random() * 0.6);
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.6 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function grassTexture(): THREE.Texture {
  return makeTexture(
    `grass@${baseSize}`,
    baseSize,
    (ctx, size) => {
      ctx.fillStyle = "#7d9b62";
      ctx.fillRect(0, 0, size, size);
      noise(ctx, size, 900, 0.35, ["#6f8f57", "#87a76b", "#5f7f4e", "#93b077"]);
      ctx.strokeStyle = "#6b8b53";
      ctx.lineWidth = 1;
      for (let index = 0; index < 160; index += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 3, y - 2 - Math.random() * 3);
        ctx.stroke();
      }
    },
    [36, 36],
  );
}

export function stoneTexture(): THREE.Texture {
  return makeTexture(
    `stone@${baseSize}`,
    baseSize,
    (ctx, size) => {
      ctx.fillStyle = "#cfc3ad";
      ctx.fillRect(0, 0, size, size);
      noise(ctx, size, 500, 0.28, ["#c2b59e", "#dad0bd", "#b8ab93"]);
      ctx.strokeStyle = "rgba(120,108,90,0.35)";
      ctx.lineWidth = 2;
      for (let row = 0; row < 4; row += 1) {
        const y = (row * size) / 4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
        const offset = row % 2 === 0 ? 0 : size / 8;
        for (let col = 0; col < 4; col += 1) {
          const x = offset + (col * size) / 4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + size / 4);
          ctx.stroke();
        }
      }
    },
    [10, 10],
  );
}

export function plasterTexture(): THREE.Texture {
  return makeTexture(
    `plaster@${baseSize}`,
    baseSize,
    (ctx, size) => {
      ctx.fillStyle = "#f1e7d7";
      ctx.fillRect(0, 0, size, size);
      noise(ctx, size, 700, 0.18, ["#e9ddc9", "#f7efdf", "#e2d5bf"]);
      ctx.strokeStyle = "rgba(190,175,150,0.18)";
      ctx.lineWidth = 1;
      for (let index = 0; index < 40; index += 1) {
        const y = Math.random() * size;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y + (Math.random() - 0.5) * 4);
        ctx.stroke();
      }
    },
    [3, 2],
  );
}

export function woodTexture(): THREE.Texture {
  return makeTexture(
    `wood@${baseSize}`,
    baseSize,
    (ctx, size) => {
      ctx.fillStyle = "#8a6a4f";
      ctx.fillRect(0, 0, size, size);
      for (let index = 0; index < 60; index += 1) {
        ctx.strokeStyle = `rgba(${90 + Math.random() * 40}, ${60 + Math.random() * 30}, ${40 + Math.random() * 25}, ${0.15 + Math.random() * 0.25})`;
        ctx.lineWidth = 0.6 + Math.random() * 1.8;
        const x = Math.random() * size;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 6, size / 3, x - 6, (size * 2) / 3, x + 2, size);
        ctx.stroke();
      }
    },
    [2, 2],
  );
}

export function roofTexture(): THREE.Texture {
  return makeTexture(
    `roof@${baseSize}`,
    baseSize,
    (ctx, size) => {
      ctx.fillStyle = "#a4553f";
      ctx.fillRect(0, 0, size, size);
      const rows = 8;
      const cols = 6;
      for (let row = 0; row < rows; row += 1) {
        const y = (row * size) / rows;
        ctx.fillStyle = row % 2 === 0 ? "#9c4e3a" : "#ad5b45";
        ctx.fillRect(0, y, size, size / rows);
        for (let col = 0; col < cols; col += 1) {
          const x = (col * size) / cols + (row % 2 === 0 ? 0 : size / (cols * 2));
          ctx.strokeStyle = "rgba(70,30,20,0.35)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y + size / rows, size / cols / 2, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
      }
      noise(ctx, size, 300, 0.15, ["#8f4633", "#b96750"]);
    },
    [4, 2],
  );
}

export function shadowTexture(): THREE.Texture {
  return makeTexture(
    "shadow",
    128,
    (ctx, size) => {
      const gradient = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
      gradient.addColorStop(0, "rgba(0,0,0,0.42)");
      gradient.addColorStop(0.55, "rgba(0,0,0,0.22)");
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
    },
    [1, 1],
  );
}
function makeRectTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}

/** 道しるべ用の横長ラベル。 */
export function signTexture(title: string): THREE.Texture {
  return makeRectTexture(`sign:${title}`, 512, 160, (ctx, width, height) => {
    ctx.fillStyle = "#f6ecd9";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "#d9cbb6";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    ctx.fillStyle = "#5c4a36";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // 2行に収まるまでフォントを縮める
    let fontSize = 46;
    let lines: string[] = [];
    for (; fontSize >= 20; fontSize -= 2) {
      ctx.font = `600 ${fontSize}px serif`;
      const built: string[] = [];
      let current = "";
      for (const char of Array.from(title)) {
        if (ctx.measureText(current + char).width > width - 80 && current.length > 0) {
          built.push(current);
          current = char;
        } else {
          current += char;
        }
      }
      if (current) built.push(current);
      lines = built;
      if (built.length <= 2) break;
    }

    const visible = lines.slice(0, 2);
    const lineHeight = fontSize * 1.15;
    visible.forEach((line, index) => {
      const y = height / 2 + (index - (visible.length - 1) / 2) * lineHeight;
      ctx.fillText(line, width / 2, y);
    });
  });
}

/** 水面用。ゆるい波紋の線を描いたタイル。 */
export function waterTexture(): THREE.Texture {
  return makeTexture(
    `water@${baseSize}`,
    baseSize,
    (ctx, size) => {
      ctx.fillStyle = "#8ec4dc";
      ctx.fillRect(0, 0, size, size);
      for (let index = 0; index < 26; index += 1) {
        ctx.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.16})`;
        ctx.lineWidth = 1 + Math.random() * 2.5;
        const y = (index / 26) * size;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 8) {
          const wave = Math.sin((x / size) * Math.PI * 4 + index) * 3.5;
          if (x === 0) ctx.moveTo(x, y + wave);
          else ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
      }
      noise(ctx, size, 120, 0.18, ["#a9d6e8", "#7db8d2"]);
    },
    [6, 6],
  );
}

/** 滝用。縦に流れる筋。 */
export function waterfallTexture(): THREE.Texture {
  return makeTexture(
    `waterfall@${baseSize}`,
    128,
    (ctx, size) => {
      ctx.fillStyle = "#bfe0ee";
      ctx.fillRect(0, 0, size, size);
      for (let index = 0; index < 18; index += 1) {
        ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.4})`;
        const x = Math.random() * size;
        const w = 2 + Math.random() * 5;
        ctx.fillRect(x, 0, w, size);
      }
      noise(ctx, size, 80, 0.25, ["#e6f5fb", "#9ccbdf"]);
    },
    [1, 2],
  );
}

/** 地面の色むら用の、ぼかした円。 */
export function patchTexture(): THREE.Texture {
  return makeTexture(`patch@${baseSize}`, 128, (ctx, size) => {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,0.9)");
    gradient.addColorStop(0.55, "rgba(255,255,255,0.45)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
}
