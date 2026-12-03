import type { Router } from "../lib/router";
import { HttpError, json, readJson, requireUser } from "../lib/http";
import { nowIso } from "../lib/clock";
import { museumUpdateSchema } from "@shared/schemas";
import { buildMuseumSummary } from "../services/museumView";
import { updateMuseum } from "../repositories/museumRepo";

export function registerMuseumRoutes(router: Router): void {
  router.get("/api/museum", async (ctx) => {
    const user = requireUser(ctx);
    const summary = await buildMuseumSummary(ctx.env, user.id);
    if (!summary) throw new HttpError(404, "NOT_FOUND", "博物館がまだ作成されていません");
    return json(summary);
  });

  router.patch("/api/museum", async (ctx) => {
    const user = requireUser(ctx);
    if (!user.museumId) throw new HttpError(404, "NOT_FOUND", "博物館がまだ作成されていません");

    const body = museumUpdateSchema.parse(await readJson(ctx.request));
    await updateMuseum(ctx.env, user.museumId, {
      name: body.name,
      themeId: body.themeId,
      defaultViewMode: body.defaultViewMode,
      storeOriginals: body.storeOriginals,
      now: nowIso(),
    });

    const summary = await buildMuseumSummary(ctx.env, user.id);
    return json(summary);
  });
}