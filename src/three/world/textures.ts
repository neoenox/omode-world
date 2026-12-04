import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();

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
    "grass",
    256,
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
    "stone",
    256,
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
    "plaster",
    256,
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
    "wood",
    256,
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
    "roof",
    256,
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
    ctx.font = "600 44px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const chars = Array.from(title);
    const lines: string[] = [];
    let current = "";
    for (const char of chars) {
      if (ctx.measureText(current + char).width > width - 80 && current.length > 0) {
        lines.push(current);
        current = char;
      } else {
        current += char;
      }
    }
    if (current) lines.push(current);

    const visible = lines.slice(0, 2);
    visible.forEach((line, index) => {
      const y = height / 2 + (index - (visible.length - 1) / 2) * 52;
      ctx.fillText(line, width / 2, y);
    });
  });
}
