import type { Router } from "../lib/router";
import { json, requireUser } from "../lib/http";
import { listCategories } from "../repositories/categoryRepo";
import { toCategory } from "../services/mappers";

export function registerCategoryRoutes(router: Router): void {
  router.get("/api/categories", async (ctx) => {
    requireUser(ctx);
    const rows = await listCategories(ctx.env);
    return json({ items: rows.map(toCategory) });
  });
}