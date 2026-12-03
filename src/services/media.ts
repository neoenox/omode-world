import { ApiError, postJson } from "./api/client";

export interface PreparedImage {
  original: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

async function encode(bitmap: ImageBitmap, maxEdge: number, quality: number) {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("画像を処理できませんでした");

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/webp", quality);
  });
  if (!blob) throw new Error("画像を変換できませんでした（WebP 非対応のブラウザ）");

  return { blob, width, height };
}

/**
 * 端末側で再エンコードする。canvas を通すことで EXIF（GPS・撮影日時・端末情報）は
 * すべて失われる。長辺 2048px の WebP と 512px のサムネイルを作る。
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await createImageBitmap(file);
  }

  try {
    const original = await encode(bitmap, 2048, 0.85);
    const thumb = await encode(bitmap, 512, 0.82);
    return {
      original: original.blob,
      thumb: thumb.blob,
      width: original.width,
      height: original.height,
    };
  } finally {
    bitmap.close();
  }
}

async function putBinary(path: string, body: Blob, contentType: string): Promise<void> {
  const response = await fetch(path, {
    method: "PUT",
    body,
    credentials: "same-origin",
    headers: { "content-type": contentType },
  });

  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as { code?: string; detail?: string } | null;
    throw new ApiError(
      response.status,
      problem?.code ?? "UPLOAD_FAILED",
      problem?.detail ?? "アップロードに失敗しました",
    );
  }
}

const SOURCE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function uploadImage(
  file: File,
  options: {
    keepOriginal?: boolean;
    onProgress?: (stage: "encode" | "upload" | "complete") => void;
  } = {},
): Promise<{ mediaId: string; width: number; height: number }> {
  const onProgress = options.onProgress;
  onProgress?.("encode");
  const prepared = await prepareImage(file);

  onProgress?.("upload");
  const started = await postJson<{ uploadId: string }>("/api/media/upload", {
    mediaType: "image",
    contentType: "image/webp",
    fileName: file.name.slice(0, 120),
  });

  await putBinary(`/api/media/upload/${started.uploadId}?variant=original`, prepared.original, "image/webp");
  await putBinary(`/api/media/upload/${started.uploadId}?variant=thumb`, prepared.thumb, "image/webp");

  // 元の写真を残す設定のときだけ、原本をそのまま保存する
  if (options.keepOriginal && SOURCE_TYPES.has(file.type) && file.size <= 20 * 1024 * 1024) {
    try {
      await putBinary(
        `/api/media/upload/${started.uploadId}?variant=source`,
        file,
        file.type,
      );
    } catch {
      // 原本の保存に失敗しても、圧縮版があれば記録は成立させる
    }
  }

  onProgress?.("complete");
  await postJson("/api/media/complete", {
    uploadId: started.uploadId,
    width: prepared.width,
    height: prepared.height,
  });

  return { mediaId: started.uploadId, width: prepared.width, height: prepared.height };
}
export async function uploadAudio(
  blob: Blob,
  durationMs: number,
): Promise<{ mediaId: string }> {
  const contentType = blob.type || "audio/webm";
  const started = await postJson<{ uploadId: string }>("/api/media/upload", {
    mediaType: "audio",
    contentType,
  });

  await putBinary(`/api/media/upload/${started.uploadId}`, blob, contentType);
  await postJson("/api/media/complete", {
    uploadId: started.uploadId,
    durationMs: Math.round(durationMs),
  });

  return { mediaId: started.uploadId };
}

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const seconds = Number.isFinite(video.duration) ? video.duration : 0;
      URL.revokeObjectURL(url);
      resolve(Math.round(seconds * 1000));
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    video.src = url;
  });
}

/** 動画は変換せずそのまま送る（上限50MB）。 */
export async function uploadVideo(
  file: File,
  onProgress?: (stage: "upload" | "complete") => void,
): Promise<{ mediaId: string; durationMs: number }> {
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error("動画は50MBまでです。短く切るか、小さいファイルを選んでください。");
  }

  const contentType = file.type || "video/webm";
  const durationMs = await readVideoDuration(file);

  onProgress?.("upload");
  const started = await postJson<{ uploadId: string }>("/api/media/upload", {
    mediaType: "video",
    contentType,
  });

  await putBinary(`/api/media/upload/${started.uploadId}`, file, contentType);

  onProgress?.("complete");
  await postJson("/api/media/complete", { uploadId: started.uploadId, durationMs });

  return { mediaId: started.uploadId, durationMs };
}
