import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { api, postJson } from "./api/client";
import { uploadRawMedia } from "./media";

export interface BackupMediaEntry {
  id: string;
  mediaType: string;
  role: string;
  mimeType: string;
  file: string;
  sourceFile: string | null;
}

export interface BackupManifest {
  formatVersion: number;
  exportedAt: string;
  world: { name: string };
  children: Array<{ id: string; displayName: string; birthDate: string; sortOrder: number }>;
  memories: Array<{
    id: string;
    title: string;
    categoryKey: string;
    eventDate: string;
    description: string | null;
    childComment: string | null;
    parentComment: string | null;
    childId: string | null;
    videoMode: string;
    createdAt: string;
    media: BackupMediaEntry[];
  }>;
}

const MAX_IMPORT_BYTES = 500 * 1024 * 1024;

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportBackup(
  onProgress?: (message: string) => void,
): Promise<{ memories: number; files: number }> {
  onProgress?.("バックアップ情報を集めています");
  const manifest = await api<BackupManifest>("/api/backup/manifest");

  const files: Record<string, Uint8Array> = {
    "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
  };

  let count = 0;
  const total = manifest.memories.reduce((sum, memory) => sum + memory.media.length, 0);
  let index = 0;

  for (const memory of manifest.memories) {
    for (const medium of memory.media) {
      index += 1;
      onProgress?.(`写真をまとめています（${index}/${total}）`);

      const response = await fetch(`/api/media/${medium.id}/content`, {
        credentials: "same-origin",
      });
      if (response.ok) {
        files[medium.file] = new Uint8Array(await response.arrayBuffer());
        count += 1;
      }

      if (medium.sourceFile) {
        const source = await fetch(`/api/media/${medium.id}/content?variant=source`, {
          credentials: "same-origin",
        });
        if (source.ok) {
          files[medium.sourceFile] = new Uint8Array(await source.arrayBuffer());
          count += 1;
        }
      }
    }
  }

  onProgress?.("ZIPを作成しています");
  // 画像はすでに圧縮済みなので、ZIPは無圧縮で作る（速く、メモリも抑えられる）
  const zipped = zipSync(files, { level: 0 });
  const stamp = new Date().toISOString().slice(0, 10);
  download(new Blob([zipped], { type: "application/zip" }), `omode-backup-${stamp}.zip`);

  return { memories: manifest.memories.length, files: count };
}

export async function importBackup(
  file: File,
  onProgress?: (message: string) => void,
): Promise<{ memories: number; media: number; children: number }> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error("バックアップは500MBまでです");
  }

  onProgress?.("ZIPを読み込んでいます");
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));

  const manifestBytes = entries["manifest.json"];
  if (!manifestBytes) throw new Error("manifest.json が見つかりません");

  const manifest = JSON.parse(strFromU8(manifestBytes)) as BackupManifest;
  if (!manifest || !Array.isArray(manifest.memories)) {
    throw new Error("バックアップの内容が不正です");
  }

  onProgress?.("記録を作成しています");
  const result = await postJson<{
    children: number;
    memories: number;
    media: Array<{ oldId: string; newId: string; mimeType: string; hasSource: boolean }>;
  }>("/api/backup/import", { manifest });

  const mediaById = new Map<string, BackupMediaEntry>();
  for (const memory of manifest.memories) {
    for (const medium of memory.media) mediaById.set(medium.id, medium);
  }

  let uploaded = 0;
  for (const [index, item] of result.media.entries()) {
    const medium = mediaById.get(item.oldId);
    if (!medium) continue;

    onProgress?.(`写真を戻しています（${index + 1}/${result.media.length}）`);

    const bytes = entries[medium.file];
    if (bytes) {
      await uploadRawMedia(item.newId, new Blob([bytes], { type: item.mimeType }), item.mimeType);
      uploaded += 1;
    }

    if (medium.sourceFile) {
      const sourceBytes = entries[medium.sourceFile];
      if (sourceBytes) {
        await uploadRawMedia(
          item.newId,
          new Blob([sourceBytes], { type: item.mimeType }),
          item.mimeType,
        ).catch(() => undefined);
      }
    }
  }

  return { memories: result.memories, media: uploaded, children: result.children };
}