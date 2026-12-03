import type { Ctx, Env } from "./types";
import { Router } from "./lib/router";
import { HttpError, problem } from "./lib/http";
import { resolveSession } from "./auth/session";
import { registerHealthRoutes } from "./routes/health";
import { registerAuthRoutes } from "./routes/auth";
import { registerMuseumRoutes } from "./routes/museum";
import { registerChildRoutes } from "./routes/children";
import { registerCategoryRoutes } from "./routes/categories";
import { registerRoomRoutes } from "./routes/rooms";
import { registerUnlockRoutes } from "./routes/unlocks";
import { registerExhibitRoutes } from "./routes/exhibits";
import { registerMediaRoutes } from "./routes/media";
import { registerSceneRoutes } from "./routes/scene";
import { registerWorldRoutes } from "./routes/world";
import { registerBackupRoutes } from "./routes/backup";
import { registerAccountRoutes } from "./routes/account";
import { registerDevRoutes } from "./routes/dev";
import { ZodError } from "zod";
import { purgeExpired } from "./services/purge";

const router = new Router();

registerHealthRoutes(router);
registerAuthRoutes(router);
registerMuseumRoutes(router);
registerChildRoutes(router);
registerCategoryRoutes(router);
registerRoomRoutes(router);
registerUnlockRoutes(router);
registerExhibitRoutes(router);
registerMediaRoutes(router);
registerSceneRoutes(router);
registerWorldRoutes(router);
registerBackupRoutes(router);
registerAccountRoutes(router);
registerDevRoutes(router);

function assertSameOrigin(request: Request, env: Env): void {
  if (request.method === "GET" || request.method === "HEAD") return;

  const origin = request.headers.get("origin");
  if (!origin) return;

  const expected = new URL(request.url).origin;
  if (origin !== expected && origin !== env.APP_ORIGIN) {
    throw new HttpError(403, "FORBIDDEN", "許可されていないオリジンからのリクエストです");
  }
}

function withSecurityHeaders(response: Response, requestId: string, env: Env): Response {
  const headers = new Headers(response.headers);

  headers.set("x-request-id", requestId);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "no-referrer");
  headers.set("cross-origin-opener-policy", "same-origin");
  headers.set(
    "permissions-policy",
    'camera=(self), microphone=(self), geolocation=()',
  );
  headers.set(
    "content-security-policy",
    [
      "default-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' blob: data:",
      "media-src 'self' blob:",
      "worker-src 'self' blob:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "object-src 'none'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join("; "),
  );

  if (env.ENVIRONMENT !== "development") {
    headers.set("strict-transport-security", "max-age=31536000; includeSubDomains");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function handleError(error: unknown, requestId: string): Response {
  if (error instanceof HttpError) {
    return problem(error.status, error.code, error.detail, requestId, error.extra);
  }

  if (error instanceof ZodError) {
    return problem(422, "VALIDATION_ERROR", "入力内容を確認してください", requestId, {
      errors: error.issues.map((issue) => ({
        pointer: `/${issue.path.join("/")}`,
        code: issue.code,
        message: issue.message,
      })),
    });
  }

  console.error(`[${requestId}]`, error);
  return problem(500, "INTERNAL", "サーバーエラーが発生しました", requestId);
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      purgeExpired(env).then((result) => {
        console.log("purge", JSON.stringify(result));
      }),
    );
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const requestId = crypto.randomUUID();

    if (!url.pathname.startsWith("/api/")) {
      return withSecurityHeaders(await env.ASSETS.fetch(request), requestId, env);
    }

    try {
      const match = router.match(request.method, url.pathname);
      if (!match) throw new HttpError(404, "NOT_FOUND", "エンドポイントが存在しません");

      assertSameOrigin(request, env);

      const session = await resolveSession(request, env);
      const ctx: Ctx = {
        request,
        env,
        url,
        params: match.params,
        requestId,
        user: session?.user ?? null,
        sessionId: session?.sessionId ?? null,
      };

      const response = await match.handler(ctx);
      return withSecurityHeaders(response, requestId, env);
    } catch (error) {
      return withSecurityHeaders(handleError(error, requestId), requestId, env);
    }
  },
} satisfies ExportedHandler<Env>;