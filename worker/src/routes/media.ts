import type { Router } from "../lib/router";
import { HttpError, json, requireMuseum } from "../lib/http";

interface MediaRow {
  id: string;
  object_key: string;
  mime_type: string;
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
  router.get("/api/media/:id/content", async (ctx) => {
    const { museumId } = requireMuseum(ctx);

    const row = await ctx.env.DB.prepare(
      `SELECT m.id, m.object_key, m.mime_type
         FROM media_assets m
         JOIN exhibits e ON e.id = m.exhibit_id AND e.museum_id = ?
        WHERE m.id = ? AND m.deleted_at IS NULL AND m.status = 'ready'`,
    )
      .bind(museumId, ctx.params.id)
      .first<MediaRow>();

    if (!row) throw new HttpError(404, "NOT_FOUND", "メディアが見つかりません");

    const rangeHeader = ctx.request.headers.get("range");
    const range = rangeHeader ? parseRange(rangeHeader) : null;
    const object = await ctx.env.MEDIA.get(row.object_key, range ? { range } : undefined);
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

  router.post("/api/media/upload", () => {
    throw new HttpError(501, "NOT_IMPLEMENTED", "メディアのアップロードは Phase 3 で実装します");
  });

  router.post("/api/media/complete", () => {
    throw new HttpError(501, "NOT_IMPLEMENTED", "メディアのアップロードは Phase 3 で実装します");
  });

  router.get("/api/media/:id/url", () => {
    throw new HttpError(501, "NOT_IMPLEMENTED", "署名付きURLは Phase 6 で実装します");
  });

  router.delete("/api/media/:id", () => {
    throw new HttpError(501, "NOT_IMPLEMENTED", "メディア削除は Phase 3 で実装します");
  });

  router.get("/api/media/:id", (_ctx) => json({ ok: false }, { status: 501 }));
}