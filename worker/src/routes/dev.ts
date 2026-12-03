import type { Router } from "../lib/router";
import { HttpError, json, readJson } from "../lib/http";
import { nowIso } from "../lib/clock";
import { ulid } from "../lib/ids";
import { findCategoryByKey } from "../repositories/categoryRepo";
import { findMuseumByOwner } from "../repositories/museumRepo";
import { placeExhibit } from "../services/placement";
import { evaluateUnlocks } from "../services/unlock";
import { requireUser } from "../lib/http";
import { purgeExpired } from "../services/purge";
import { limitsFromEnv, museumUsage } from "../services/quota";
import { ensureWorld, getWorldSummary } from "../services/world";

const SAMPLES = [
  { title: "クレヨンで描いた家", categoryKey: "drawing", eventDate: "2024-06-15" },
  { title: "どんぐりのコレクション", categoryKey: "nature", eventDate: "2025-10-02" },
  { title: "はじめての自転車", categoryKey: "memory", eventDate: "2025-04-20" },
  { title: "「なんで空は青いの？」", categoryKey: "words", eventDate: "2026-01-11" },
  { title: "はさみで切った星", categoryKey: "craft", eventDate: "2024-12-24" },
] as const;

/** 開発専用。クォータと削除ジョブの動作確認用。 */
function assertDev(ctx: { env: { ALLOW_DEV_LOGIN?: string; ENVIRONMENT: string } }): void {
  if (ctx.env.ALLOW_DEV_LOGIN !== "true" || ctx.env.ENVIRONMENT === "production") {
    throw new HttpError(404, "NOT_FOUND", "エンドポイントが存在しません");
  }
}

export function registerDevRoutes(router: Router): void {
  router.get("/api/dev/usage", async (ctx) => {
    assertDev(ctx);
    const user = requireUser(ctx);
    const museum = await findMuseumByOwner(ctx.env, user.id);
    if (!museum) throw new HttpError(409, "MUSEUM_REQUIRED", "博物館がありません");

    return json({
      usage: await museumUsage(ctx.env, museum.id),
      limits: limitsFromEnv(ctx.env),
    });
  });

  router.post("/api/dev/rebuild-world", async (ctx) => {
    assertDev(ctx);
    const user = requireUser(ctx);
    const museum = await findMuseumByOwner(ctx.env, user.id);
    if (!museum) throw new HttpError(409, "MUSEUM_REQUIRED", "博物館がありません");

    const world = await ensureWorld(ctx.env, museum.id);
    await ctx.env.DB.batch([
      ctx.env.DB.prepare("DELETE FROM memory_object_links WHERE object_id IN (SELECT id FROM world_objects WHERE world_id = ?)").bind(world.id),
      ctx.env.DB.prepare("DELETE FROM world_objects WHERE world_id = ?").bind(world.id),
    ]);

    return json(await getWorldSummary(ctx.env, museum.id));
  });

  router.post("/api/dev/purge", async (ctx) => {
    assertDev(ctx);
    return json(await purgeExpired(ctx.env));
  });

  router.post("/api/dev/expire-media", async (ctx) => {
    assertDev(ctx);
    const user = requireUser(ctx);
    const museum = await findMuseumByOwner(ctx.env, user.id);
    if (!museum) throw new HttpError(409, "MUSEUM_REQUIRED", "博物館がありません");

    const body = (await readJson(ctx.request).catch(() => ({}))) as { id?: string };
    if (!body.id) throw new HttpError(422, "VALIDATION_ERROR", "id が必要です");

    const result = await ctx.env.DB.prepare(
      "UPDATE media_assets SET deleted_at = ?, purge_after = ? WHERE museum_id = ? AND id = ?",
    )
      .bind(nowIso(), nowIso(), museum.id, body.id)
      .run();

    if ((result.meta.changes ?? 0) === 0) {
      throw new HttpError(404, "NOT_FOUND", "メディアが見つかりません");
    }
    return json({ ok: true });
  });


  router.post("/api/dev/seed-exhibits", async (ctx) => {
    if (ctx.env.ALLOW_DEV_LOGIN !== "true" || ctx.env.ENVIRONMENT === "production") {
      throw new HttpError(404, "NOT_FOUND", "エンドポイントが存在しません");
    }

    const user = requireUser(ctx);
    const museum = await findMuseumByOwner(ctx.env, user.id);
    if (!museum) throw new HttpError(409, "MUSEUM_REQUIRED", "博物館がありません");

    const body = (await readJson(ctx.request).catch(() => ({}))) as { count?: number };
    const count = Math.min(Math.max(body.count ?? SAMPLES.length, 1), SAMPLES.length);

    const existing = await ctx.env.DB.prepare(
      "SELECT COUNT(*) AS count FROM exhibits WHERE museum_id = ? AND deleted_at IS NULL",
    )
      .bind(museum.id)
      .first<{ count: number }>();

    const created: string[] = [];
    const now = nowIso();

    if ((existing?.count ?? 0) === 0) {
      for (const sample of SAMPLES.slice(0, count)) {
        const category = await findCategoryByKey(ctx.env, sample.categoryKey);
        if (!category) continue;

        const id = ulid();
        await ctx.env.DB.prepare(
          `INSERT INTO exhibits (id, museum_id, title, category_id, description, event_date, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            id,
            museum.id,
            sample.title,
            category.id,
            "開発用のサンプル展示物です。",
            sample.eventDate,
            now,
            now,
          )
          .run();

        await placeExhibit(ctx.env, {
          museumId: museum.id,
          exhibitId: id,
          categoryKey: sample.categoryKey,
        });
        created.push(id);
      }
    }

    const newlyUnlocked = await evaluateUnlocks(ctx.env, museum.id);

    return json({ created: created.length, newlyUnlocked: newlyUnlocked.map((rule) => rule.label) });
  });
}