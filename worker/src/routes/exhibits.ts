import type { Router } from "../lib/router";
import { HttpError, json, readJson, requireIfMatch, requireMuseum } from "../lib/http";
import { base64UrlDecode, base64UrlEncode } from "../lib/crypto";
import { countByCategory, countAllExhibits, listExhibits } from "../repositories/exhibitRepo";
import { toExhibitSummary } from "../services/mappers";
import { exhibitCreateSchema, exhibitUpdateSchema } from "@shared/schemas";
import {
  createExhibit,
  deleteExhibit,
  loadCreatedExhibit,
  restoreExhibit,
  updateExhibit,
} from "../services/exhibitService";

function encodeCursor(eventDate: string, id: string): string {
  return base64UrlEncode(new TextEncoder().encode(`${eventDate}|${id}`));
}

function decodeCursor(value: string): { eventDate: string; id: string } {
  const text = new TextDecoder().decode(base64UrlDecode(value));
  const [eventDate, id] = text.split("|");
  if (!eventDate || !id) throw new HttpError(400, "BAD_REQUEST", "カーソルが不正です");
  return { eventDate, id };
}

function parseLimit(raw: string | null): number {
  if (!raw) return 50;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 200) {
    throw new HttpError(400, "BAD_REQUEST", "limit は 1〜200 の整数で指定してください");
  }
  return value;
}

export function registerExhibitRoutes(router: Router): void {
  router.get("/api/exhibits", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const limit = parseLimit(ctx.url.searchParams.get("limit"));
    const cursorParam = ctx.url.searchParams.get("cursor");
    const cursor = cursorParam ? decodeCursor(cursorParam) : null;

    const rows = await listExhibits(ctx.env, museumId, {
      limit: limit + 1,
      cursor,
      categoryKey: ctx.url.searchParams.get("category") ?? undefined,
      childId: ctx.url.searchParams.get("child") ?? undefined,
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];

    return json({
      items: page.map(toExhibitSummary),
      nextCursor: hasMore && last ? encodeCursor(last.event_date, last.id) : null,
      hasMore,
    });
  });

  router.post("/api/exhibits", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const body = exhibitCreateSchema.parse(await readJson(ctx.request));

    const result = await createExhibit(ctx.env, museumId, body);
    const row = await loadCreatedExhibit(ctx.env, museumId, result.id);

    return json(
      {
        exhibit: toExhibitSummary(row),
        newlyUnlocked: result.newlyUnlocked,
        worldChanges: result.worldChanges,
      },
      { status: 201 },
    );
  });

  router.post("/api/exhibits/:id/restore", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    await restoreExhibit(ctx.env, museumId, ctx.params.id);
    return json({ ok: true });
  });

  router.patch("/api/exhibits/:id", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const version = requireIfMatch(ctx);
    const body = exhibitUpdateSchema.parse(await readJson(ctx.request));
    const updated = await updateExhibit(ctx.env, museumId, ctx.params.id, version, body);
    return json({ ok: true, version: updated.version });
  });

  router.delete("/api/exhibits/:id", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const version = requireIfMatch(ctx);
    await deleteExhibit(ctx.env, museumId, ctx.params.id, version);
    return json({ ok: true });
  });

  router.get("/api/exhibits/deleted", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const now = Date.now();

    const rows = await ctx.env.DB.prepare(
      `SELECT e.id, e.title, c.category_key, c.name AS category_name, e.event_date,
              e.child_id, ch.birth_date, e.deleted_at,
              (SELECT m.id FROM media_assets m
                WHERE m.exhibit_id = e.id AND m.deleted_at IS NULL AND m.status = 'ready'
                  AND m.media_type = 'image'
                ORDER BY CASE m.role WHEN 'hero' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, m.sort_order
                LIMIT 1) AS thumb_id
         FROM exhibits e
         JOIN categories c ON c.id = e.category_id
         LEFT JOIN children ch ON ch.id = e.child_id
        WHERE e.museum_id = ? AND e.deleted_at IS NOT NULL
        ORDER BY e.deleted_at DESC
        LIMIT 100`,
    )
      .bind(museumId)
      .all<{
        id: string;
        title: string;
        category_key: string;
        category_name: string;
        event_date: string;
        child_id: string | null;
        birth_date: string | null;
        deleted_at: string;
        thumb_id: string | null;
      }>();

    const items = rows.results.map((row) => {
      const deletedAt = new Date(row.deleted_at).getTime();
      const daysLeft = Math.max(0, 30 - Math.floor((now - deletedAt) / 86_400_000));
      return {
        ...toExhibitSummary({
          id: row.id,
          title: row.title,
          category_key: row.category_key,
          category_name: row.category_name,
          event_date: row.event_date,
          child_id: row.child_id,
          birth_date: row.birth_date,
          thumb_id: row.thumb_id,
        }),
        deletedAt: row.deleted_at,
        daysLeft,
      };
    });

    return json({ items });
  });

  router.get("/api/exhibits/stats", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const [rows, total] = await Promise.all([
      countByCategory(ctx.env, museumId),
      countAllExhibits(ctx.env, museumId),
    ]);

    return json({
      total,
      byCategory: rows.map((row) => ({
        categoryKey: row.category_key,
        count: row.count,
      })),
    });
  });

  router.get("/api/exhibits/:id", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const row = await ctx.env.DB.prepare(
      `SELECT e.id, e.title, c.category_key, c.name AS category_name, e.event_date, e.child_id,
              ch.birth_date, e.description, e.child_comment, e.parent_comment, e.version,
              (SELECT m.id FROM media_assets m
                WHERE m.exhibit_id = e.id AND m.deleted_at IS NULL AND m.status = 'ready' AND m.media_type = 'image'
                ORDER BY CASE m.role WHEN 'hero' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, m.sort_order
                LIMIT 1) AS thumb_id,
              (SELECT m.id FROM media_assets m
                WHERE m.exhibit_id = e.id AND m.deleted_at IS NULL AND m.status = 'ready' AND m.media_type = 'audio'
                ORDER BY m.created_at LIMIT 1) AS audio_id,
              (SELECT m.id FROM media_assets m
                WHERE m.exhibit_id = e.id AND m.deleted_at IS NULL AND m.status = 'ready'
                  AND m.media_type = 'image' AND m.source_object_key IS NOT NULL
                ORDER BY CASE m.role WHEN 'hero' THEN 0 ELSE 1 END, m.sort_order LIMIT 1) AS source_id,
              (SELECT m.id FROM media_assets m
                WHERE m.exhibit_id = e.id AND m.deleted_at IS NULL AND m.status = 'ready'
                  AND m.media_type = 'video'
                ORDER BY m.created_at LIMIT 1) AS video_id,
              e.video_mode AS video_mode
         FROM exhibits e
         JOIN categories c ON c.id = e.category_id
         LEFT JOIN children ch ON ch.id = e.child_id
        WHERE e.museum_id = ? AND e.id = ? AND e.deleted_at IS NULL`,
    )
      .bind(museumId, ctx.params.id)
      .first<Record<string, unknown>>();

    if (!row) throw new HttpError(404, "NOT_FOUND", "展示物が見つかりません");

    const summary = toExhibitSummary({
      id: String(row.id),
      title: String(row.title),
      category_key: String(row.category_key),
      category_name: String(row.category_name),
      event_date: String(row.event_date),
      child_id: row.child_id === null ? null : String(row.child_id),
      birth_date: row.birth_date === null ? null : String(row.birth_date),
      thumb_id: row.thumb_id === null ? null : String(row.thumb_id),
    });

    return json(
      {
        ...summary,
        description: row.description,
        childComment: row.child_comment,
        parentComment: row.parent_comment,
        audioUrl: row.audio_id ? `/api/media/${String(row.audio_id)}/content` : null,
        sourceUrl: row.source_id
          ? `/api/media/${String(row.source_id)}/content?variant=source`
          : null,
        videoUrl: row.video_id ? `/api/media/${String(row.video_id)}/content` : null,
        videoMode: String(row.video_mode ?? "none"),
        version: row.version,
      },
      { headers: { etag: `"v${row.version}"` } },
    );
  });
}