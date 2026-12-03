import type { Env } from "../types";
import type { Router } from "../lib/router";
import { HttpError, json } from "../lib/http";
import { nowIso } from "../lib/clock";
import { ulid } from "../lib/ids";
import { buildMuseumSummary } from "../services/museumView";
import { createMuseumForUser } from "../services/museumSetup";
import {
  createUser,
  findUserByProvider,
  restoreUser,
} from "../repositories/userRepo";
import { findMuseumByOwner } from "../repositories/museumRepo";
import { revokeAllSessions } from "../repositories/sessionRepo";
import { clearedSessionCookie, issueSession, revokeCurrentSession } from "../auth/session";
import {
  buildAuthorizationUrl,
  clearedStateCookie,
  encodeStateCookie,
  exchangeCode,
  newStatePayload,
  readStateCookie,
  stateCookie,
} from "../auth/google";

const DEV_PROVIDER = "dev";
const DEV_PROVIDER_USER_ID = "local-dev";

async function ensureMuseum(env: Env, userId: string): Promise<void> {
  const museum = await findMuseumByOwner(env, userId);
  if (museum) return;

  // 削除猶予中（30日以内）に戻ってきた場合は、元の博物館を復元する
  const softDeleted = await env.DB.prepare(
    "SELECT id FROM museums WHERE owner_user_id = ? AND deleted_at IS NOT NULL ORDER BY updated_at DESC LIMIT 1",
  )
    .bind(userId)
    .first<{ id: string }>();

  if (softDeleted) {
    await env.DB.prepare("UPDATE museums SET deleted_at = NULL, updated_at = ? WHERE id = ?")
      .bind(nowIso(), softDeleted.id)
      .run();
    return;
  }

  await createMuseumForUser(env, { userId, name: "わが家の博物館" });
}

export function registerAuthRoutes(router: Router): void {
  router.get("/api/auth/me", async (ctx) => {
    const museum = ctx.user ? await buildMuseumSummary(ctx.env, ctx.user.id) : null;
    return json({
      user: ctx.user
        ? {
            id: ctx.user.id,
            email: ctx.user.email,
            displayName: ctx.user.displayName,
            locale: ctx.user.locale,
          }
        : null,
      museum,
    });
  });

  router.get("/api/auth/login", async (ctx) => {
    if (!ctx.env.GOOGLE_CLIENT_ID || !ctx.env.GOOGLE_CLIENT_SECRET) {
      throw new HttpError(
        501,
        "NOT_IMPLEMENTED",
        "Google OAuth が未設定です。.dev.vars か wrangler secret に GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET を設定してください",
      );
    }

    const payload = newStatePayload();
    const headers = new Headers();
    headers.set("location", await buildAuthorizationUrl(ctx.env, payload));
    headers.set("set-cookie", stateCookie(ctx.request, encodeStateCookie(payload)));
    return new Response(null, { status: 302, headers });
  });

  router.get("/api/auth/callback", async (ctx) => {
    const url = ctx.url;
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const stored = readStateCookie(ctx.request);

    if (!code || !state || !stored || stored.state !== state) {
      const headers = new Headers();
      headers.set("location", "/login?error=state");
      headers.set("set-cookie", clearedStateCookie(ctx.request));
      return new Response(null, { status: 302, headers });
    }

    const profile = await exchangeCode(ctx.env, {
      code,
      verifier: stored.verifier,
      nonce: stored.nonce,
    });

    const now = nowIso();
    let user = await findUserByProvider(ctx.env, "google", profile.sub);

    if (!user) {
      const id = ulid();
      await createUser(ctx.env, {
        id,
        provider: "google",
        providerUserId: profile.sub,
        email: profile.email,
        emailNormalized: profile.email.trim().toLowerCase(),
        displayName: profile.name,
        now,
      });
      user = { id };
    } else {
      await restoreUser(ctx.env, user.id, now);
    }

    await ensureMuseum(ctx.env, user.id);
    const { cookie } = await issueSession(ctx.env, user.id, ctx.request);

    const headers = new Headers();
    headers.set("location", "/");
    headers.append("set-cookie", cookie);
    headers.append("set-cookie", clearedStateCookie(ctx.request));
    return new Response(null, { status: 302, headers });
  });

  router.post("/api/auth/logout", async (ctx) => {
    if (ctx.sessionId) await revokeCurrentSession(ctx.env, ctx.sessionId);
    return json({ ok: true }, { headers: { "set-cookie": clearedSessionCookie(ctx.request) } });
  });

  router.post("/api/auth/sessions/revoke-all", async (ctx) => {
    if (!ctx.user) throw new HttpError(401, "AUTH_REQUIRED", "ログインが必要です");
    await revokeAllSessions(ctx.env, ctx.user.id, nowIso());
    return json({ ok: true }, { headers: { "set-cookie": clearedSessionCookie(ctx.request) } });
  });

  // 開発専用。GOOGLE_CLIENT_ID を用意せずに画面と API を通すための入口。
  router.post("/api/auth/dev-login", async (ctx) => {
    if (ctx.env.ALLOW_DEV_LOGIN !== "true" || ctx.env.ENVIRONMENT === "production") {
      throw new HttpError(404, "NOT_FOUND", "エンドポイントが存在しません");
    }

    const now = nowIso();
    let user = await findUserByProvider(ctx.env, DEV_PROVIDER, DEV_PROVIDER_USER_ID);

    if (!user) {
      const id = ulid();
      await createUser(ctx.env, {
        id,
        provider: DEV_PROVIDER,
        providerUserId: DEV_PROVIDER_USER_ID,
        email: "dev@example.local",
        emailNormalized: "dev@example.local",
        displayName: "開発ユーザー",
        now,
      });
      user = { id };
    } else {
      await restoreUser(ctx.env, user.id, now);
    }

    await ensureMuseum(ctx.env, user.id);
    const { cookie } = await issueSession(ctx.env, user.id, ctx.request);

    return json({ ok: true }, { headers: { "set-cookie": cookie } });
  });
}
