import type { Router } from "../lib/router";
import { json } from "../lib/http";

export function registerHealthRoutes(router: Router): void {
  router.get("/api/health", (ctx) =>
    json({
      ok: true,
      environment: ctx.env.ENVIRONMENT,
      time: new Date().toISOString(),
    }),
  );
}