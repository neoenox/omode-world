import type { Router } from "../lib/router";
import { json, readJson, requireMuseum } from "../lib/http";
import { nowIso } from "../lib/clock";
import { z } from "zod";
import { ensureWorld, getWorldSummary } from "../services/world";
import { limitsFromEnv, museumUsage } from "../services/quota";

const worldUpdateSchema = z.strictObject({
  name: z.string().trim().min(1).max(40),
});

export function registerWorldRoutes(router: Router): void {
  router.get("/api/world", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    return json(await getWorldSummary(ctx.env, museumId));
  });

  router.patch("/api/world", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const body = worldUpdateSchema.parse(await readJson(ctx.request));
    const world = await ensureWorld(ctx.env, museumId);

    await ctx.env.DB.prepare("UPDATE worlds SET name = ?, updated_at = ? WHERE id = ?")
      .bind(body.name, nowIso(), world.id)
      .run();

    return json(await getWorldSummary(ctx.env, museumId));
  });

  router.get("/api/storage", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const [usage, limits] = [await museumUsage(ctx.env, museumId), limitsFromEnv(ctx.env)];

    return json({
      bytes: usage.bytes,
      objects: usage.objects,
      limits,
    });
  });
}