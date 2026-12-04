import type { Router } from "../lib/router";
import { HttpError, json, readJson, requireMuseum } from "../lib/http";
import { nowIso } from "../lib/clock";
import { ulid } from "../lib/ids";
import { childCreateSchema, childUpdateSchema } from "@shared/schemas";
import { insertChild, listChildren, softDeleteChild, updateChild } from "../repositories/childRepo";
import { toChild } from "../services/mappers";

export function registerChildRoutes(router: Router): void {
  router.get("/api/children", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const rows = await listChildren(ctx.env, museumId);
    return json({ items: rows.map(toChild) });
  });

  router.post("/api/children", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const body = childCreateSchema.parse(await readJson(ctx.request));
    const existing = await listChildren(ctx.env, museumId);

    const id = body.id ?? ulid();
    await insertChild(ctx.env, {
      id,
      museumId,
      displayName: body.displayName,
      birthDate: body.birthDate,
      sortOrder: existing.length,
      now: nowIso(),
    });

    return json(toChild({ id, display_name: body.displayName, birth_date: body.birthDate, sort_order: existing.length }), { status: 201 });
  });

  router.delete("/api/children/:id", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const deleted = await softDeleteChild(ctx.env, museumId, ctx.params.id, nowIso());
    if (!deleted) throw new HttpError(404, "NOT_FOUND", "子供が見つかりません");
    return json({ ok: true });
  });

  router.patch("/api/children/:id", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const body = childUpdateSchema.parse(await readJson(ctx.request));
    const updated = await updateChild(ctx.env, museumId, ctx.params.id, {
      displayName: body.displayName,
      birthDate: body.birthDate,
      now: nowIso(),
    });

    if (!updated) throw new HttpError(404, "NOT_FOUND", "子供が見つかりません");
    return json({ ok: true });
  });
}