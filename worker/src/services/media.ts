import type { Env } from "../types";
import { HttpError } from "../lib/http";

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export type MediaKind = "image" | "audio";
export type MediaType = "image" | "audio" | "video";
export type ImageFormat = "webp" | "jpeg" | "png";
export type AudioFormat = "webm" | "mp4" | "mpeg";

export const IMAGE_MIME: Record<ImageFormat, string> = {
  webp: "image/webp",
  jpeg: "image/jpeg",
  png: "image/png",
};

export const AUDIO_MIME: Record<AudioFormat, string> = {
  webm: "audio/webm",
  mp4: "audio/mp4",
  mpeg: "audio/mpeg",
};

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let text = "";
  for (let index = 0; index < length; index += 1) text += String.fromCharCode(bytes[offset + index] ?? 0);
  return text;
}

/** マジックバイトで実際の形式を判定する。申告された Content-Type は信用しない。 */
export function sniffMedia(bytes: Uint8Array): { kind: MediaKind; format: ImageFormat | AudioFormat } | null {
  if (bytes.length < 16) return null;

  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    return { kind: "image", format: "webp" };
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { kind: "image", format: "png" };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { kind: "image", format: "jpeg" };
  }

  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { kind: "audio", format: "webm" };
  }
  if (ascii(bytes, 4, 4) === "ftyp") {
    return { kind: "audio", format: "mp4" };
  }
  if (ascii(bytes, 0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] ?? 0) >= 0xe0)) {
    return { kind: "audio", format: "mpeg" };
  }

  return null;
}

export function mimeFor(format: ImageFormat | AudioFormat): string {
  if (format in IMAGE_MIME) return IMAGE_MIME[format as ImageFormat];
  return AUDIO_MIME[format as AudioFormat];
}

export function objectKey(
  museumId: string,
  assetId: string,
  variant: "original" | "thumb" | "source",
): string {
  return `m/${museumId}/${assetId}/${variant}`;
}

export async function sha256HexOfBytes(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function readBodyWithLimit(request: Request, limit: number): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > limit) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "ファイルサイズが上限を超えています");
  }

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new HttpError(422, "VALIDATION_ERROR", "ファイルが空です");
  }
  if (buffer.byteLength > limit) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "ファイルサイズが上限を超えています");
  }

  return new Uint8Array(buffer);
}

const ALLOWED_FORMATS: Record<MediaType, ReadonlyArray<string>> = {
  image: ["webp", "jpeg", "png"],
  audio: ["webm", "mp4", "mpeg"],
  // WebM / MP4 は音声にも動画にも使われるため、コンテナで許可する
  video: ["webm", "mp4"],
};

export function assertMediaForType(
  detected: { kind: MediaKind; format: ImageFormat | AudioFormat } | null,
  expected: MediaType,
): { kind: MediaKind; format: ImageFormat | AudioFormat } {
  if (!detected || !ALLOWED_FORMATS[expected].includes(detected.format)) {
    throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "対応していないファイル形式です");
  }
  return detected;
}

export async function putObject(
  env: Env,
  key: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<string> {
  const checksum = await sha256HexOfBytes(bytes.buffer as ArrayBuffer);
  await env.MEDIA.put(key, bytes, {
    httpMetadata: { contentType, cacheControl: "private, max-age=604800, immutable" },
    sha256: checksum,
  });
  return checksum;
}