import type { Router } from "../lib/router";
import { HttpError, json, readJson, requireMuseum } from "../lib/http";
import { mediaCompleteSchema, mediaStartSchema } from "@shared/schemas";
import { nowIso, isoPlusDays } from "../lib/clock";
import { ulid } from "../lib/ids";
import {
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  assertMediaKind,
  mimeFor,
  objectKey,
  putObject,
  readBodyWithLimit,
  sniffMedia,
} from "../services/media";

interface MediaRow {
  id: string;
  museum_id: string;
  object_key: string;
  mime_type: string;
  media_type: "image" | "audio";
  status: string;
}

function parseRange(header: string): R2Range | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const start = match[1] ? Number(match[1]) : undefined;
  const end = match[2] ? Number(match[2]) : undefined;
  if (start === undefined && end === undefined) return null;
  if (start !== undefined && end === undefined) return { offset: start };
  if (start !== undefined && end !== undefined) return { offset: start, length: end - start + 1 };
  return { suffix: Number(end) };
}

export function registerMediaRoutes(router: Router): void {
  // 1) アップロード枠を作る
  router.post("/api/media/upload", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const body = mediaStartSchema.parse(await readJson(ctx.request));

    const assetId = ulid();
    const now = nowIso();

    await ctx.env.DB.prepare(
      `INSERT INTO media_assets
         (id, museum_id, object_key, media_type, mime_type, file_size, status, role, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, 'pending', 'gallery', 0, ?, ?)`,
    )
      .bind(
        assetId,
        museumId,
        objectKey(museumId, assetId, "original"),
        body.mediaType,
        body.contentType,
        now,
        now,
      )
      .run();

    return json({ uploadId: assetId, assetId }, { status: 201 });
  });

  // 2) 本体を送る（クライアントで再エンコード済みの WebP を想定）
  router.put("/api/media/upload/:uploadId", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const variant = ctx.url.searchParams.get("variant") === "thumb" ? "thumb" : "original";

    const row = await ctx.env.DB.prepare(
      `SELECT id, museum_id, object_key, mime_type, media_type, status
         FROM media_assets WHERE museum_id = ? AND id = ? AND deleted_at IS NULL`,
    )
      .bind(museumId, ctx.params.uploadId)
      .first<MediaRow>();

    if (!row) throw new HttpError(404, "NOT_FOUND", "アップロードが見つかりません");
    if (row.status !== "pending") throw new HttpError(409, "CONFLICT", "このアップロードは完了済みです");

    const limit = row.media_type === "image" ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
    const bytes = await readBodyWithLimit(ctx.request, limit);
    const detected = assertMediaKind(sniffMedia(bytes), row.media_type);
    const mime = mimeFor(detected.format);

    if (variant === "thumb" && detected.kind !== "image") {
      throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "サムネイルは画像のみです");
    }

    const key = objectKey(museumId, row.id, variant);
    const checksum = await putObject(ctx.env, key, bytes, mime);
    const now = nowIso();

    if (variant === "thumb") {
      await ctx.env.DB.prepare(
        "UPDATE media_assets SET thumb_object_key = ?, updated_at = ? WHERE museum_id = ? AND id = ?",
      )
        .bind(key, now, museumId, row.id)
        .run();
    } else {
      await ctx.env.DB.prepare(
        `UPDATE media_assets
            SET object_key = ?, mime_type = ?, file_size = ?, sha256 = ?, updated_at = ?
          WHERE museum_id = ? AND id = ?`,
      )
        .bind(key, mime, bytes.byteLength, checksum, now, museumId, row.id)
        .run();
    }

    return json({ ok: true, bytes: bytes.byteLength, mime });
  });

  // 3) 完了確定
  router.post("/api/media/complete", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const body = mediaCompleteSchema.parse(await readJson(ctx.request));
    const now = nowIso();

    const pending = await ctx.env.DB.prepare(
      `SELECT object_key, file_size FROM media_assets
        WHERE museum_id = ? AND id = ? AND status = 'pending' AND deleted_at IS NULL`,
    )
      .bind(museumId, body.uploadId)
      .first<{ object_key: string; file_size: number }>();

    if (!pending) {
      throw new HttpError(404, "NOT_FOUND", "アップロードが見つかりません");
    }

    // 本体が R2 に無いまま ready にしない（孤児レコード防止）
    const stored = await ctx.env.MEDIA.head(pending.object_key);
    if (!stored || pending.file_size <= 1) {
      throw new HttpError(422, "VALIDATION_ERROR", "ファイルがアップロードされていません");
    }

    const result = await ctx.env.DB.prepare(
      `UPDATE media_assets
          SET status = 'ready', width = COALESCE(?, width), height = COALESCE(?, height),
              duration_ms = COALESCE(?, duration_ms), updated_at = ?
        WHERE museum_id = ? AND id = ? AND status = 'pending' AND deleted_at IS NULL`,
    )
      .bind(
        body.width ?? null,
        body.height ?? null,
        body.durationMs ?? null,
        now,
        museumId,
        body.uploadId,
      )
      .run();

    if ((result.meta.changes ?? 0) === 0) {
      throw new HttpError(404, "NOT_FOUND", "アップロードが見つかりません");
    }

    return json({ ok: true, mediaId: body.uploadId });
  });

  router.get("/api/media/:id/content", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const variant = ctx.url.searchParams.get("variant") === "thumb" ? "thumb" : "original";

    const row = await ctx.env.DB.prepare(
      `SELECT m.id, m.object_key, m.thumb_object_key, m.mime_type
         FROM media_assets m
         JOIN exhibits e ON e.id = m.exhibit_id AND e.museum_id = ?
        WHERE m.id = ? AND m.deleted_at IS NULL AND m.status = 'ready'`,
    )
      .bind(museumId, ctx.params.id)
      .first<{ id: string; object_key: string; thumb_object_key: string | null; mime_type: string }>();

    if (!row) throw new HttpError(404, "NOT_FOUND", "メディアが見つかりません");

    const key = variant === "thumb" && row.thumb_object_key ? row.thumb_object_key : row.object_key;
    const rangeHeader = ctx.request.headers.get("range");
    const range = rangeHeader ? parseRange(rangeHeader) : null;
    const object = await ctx.env.MEDIA.get(key, range ? { range } : undefined);
    if (!object) throw new HttpError(404, "NOT_FOUND", "メディアが見つかりません");

    const headers = new Headers();
    headers.set("content-type", row.mime_type);
    headers.set("cache-control", "private, max-age=604800, immutable");
    headers.set("etag", object.httpEtag);
    headers.set("accept-ranges", "bytes");
    headers.set("x-content-type-options", "nosniff");

    if (ctx.request.headers.get("if-none-match") === object.httpEtag) {
      return new Response(null, { status: 304, headers });
    }

    const status = range ? 206 : 200;
    if (range && object.range && "offset" in object.range && object.range.offset !== undefined) {
      const offset = object.range.offset;
      const length = object.range.length ?? object.size - offset;
      headers.set("content-range", `bytes ${offset}-${offset + length - 1}/${object.size}`);
    }

    return new Response(object.body, { status, headers });
  });

  router.delete("/api/media/:id", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const now = nowIso();
    const result = await ctx.env.DB.prepare(
      `UPDATE media_assets SET deleted_at = ?, purge_after = ?, updated_at = ?
        WHERE museum_id = ? AND id = ? AND deleted_at IS NULL`,
    )
      .bind(now, isoPlusDays(30), now, museumId, ctx.params.id)
      .run();

    if ((result.meta.changes ?? 0) === 0) {
      throw new HttpError(404, "NOT_FOUND", "メディアが見つかりません");
    }
    return json({ ok: true });
  });

  router.get("/api/media/:id/url", () => {
    throw new HttpError(501, "NOT_IMPLEMENTED", "署名付きURLは Phase 6 で実装します");
  });
}