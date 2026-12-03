import type { Env } from "../types";
import { HttpError } from "../lib/http";

/** 博物館あたりの上限（仕様 §6-11）。 */
export const MAX_MUSEUM_BYTES = 5 * 1024 * 1024 * 1024;
export const MAX_MUSEUM_OBJECTS = 20_000;

export interface MuseumUsage {
  objects: number;
  bytes: number;
}

export interface QuotaLimits {
  bytes: number;
  objects: number;
}

export function limitsFromEnv(env: Env): QuotaLimits {
  const bytes = Number(env.MAX_MUSEUM_BYTES ?? "");
  const objects = Number(env.MAX_MUSEUM_OBJECTS ?? "");
  return {
    bytes: Number.isFinite(bytes) && bytes > 0 ? bytes : MAX_MUSEUM_BYTES,
    objects: Number.isFinite(objects) && objects > 0 ? objects : MAX_MUSEUM_OBJECTS,
  };
}

export type QuotaDecision =
  | { ok: true }
  | { ok: false; reason: "bytes" | "objects"; used: number; limit: number };

/** 追加後の利用量が上限を超えるかを判定する。 */
export function evaluateQuota(
  usage: MuseumUsage,
  additional: { bytes?: number; objects?: number },
  limits: QuotaLimits,
): QuotaDecision {
  const bytes = usage.bytes + (additional.bytes ?? 0);
  if (bytes > limits.bytes) {
    return { ok: false, reason: "bytes", used: usage.bytes, limit: limits.bytes };
  }

  const objects = usage.objects + (additional.objects ?? 0);
  if (objects > limits.objects) {
    return { ok: false, reason: "objects", used: usage.objects, limit: limits.objects };
  }

  return { ok: true };
}

export async function museumUsage(env: Env, museumId: string): Promise<MuseumUsage> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS objects,
            COALESCE(SUM(file_size + COALESCE(source_size, 0)), 0) AS bytes
       FROM media_assets
      WHERE museum_id = ? AND deleted_at IS NULL`,
  )
    .bind(museumId)
    .first<{ objects: number; bytes: number }>();

  return { objects: row?.objects ?? 0, bytes: row?.bytes ?? 0 };
}

export async function assertWithinQuota(
  env: Env,
  museumId: string,
  additional: { bytes?: number; objects?: number },
): Promise<void> {
  const [usage, limits] = [await museumUsage(env, museumId), limitsFromEnv(env)];
  const decision = evaluateQuota(usage, additional, limits);
  if (decision.ok) return;

  if (decision.reason === "bytes") {
    throw new HttpError(
      413,
      "QUOTA_EXCEEDED",
      `この博物館の保存容量（${Math.round(limits.bytes / 1024 / 1024)}MB）がいっぱいです。不要な展示物を削除してください。`,
      { usedBytes: decision.used, limitBytes: decision.limit },
    );
  }

  throw new HttpError(
    413,
    "QUOTA_EXCEEDED",
    `この博物館のファイル数の上限（${limits.objects.toLocaleString()}件）に達しました。`,
    { usedObjects: decision.used, limitObjects: decision.limit },
  );
}