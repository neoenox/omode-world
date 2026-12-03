import type { AuthUser, Env } from "../types";
import { sha256Hex, parseCookies, randomToken } from "../lib/crypto";
import { isoPlusDays, nowIso } from "../lib/clock";
import { ulid } from "../lib/ids";
import { findSessionByTokenHash, insertSession, revokeSession, touchSession } from "../repositories/sessionRepo";
import { findUserById } from "../repositories/userRepo";
import { findMuseumByOwner } from "../repositories/museumRepo";

export const SESSION_COOKIE = "__Host-sess";
export const SESSION_COOKIE_DEV = "sess";
const ABSOLUTE_DAYS = 30;
const IDLE_DAYS = 7;
const TOUCH_INTERVAL_MS = 5 * 60_000;

export function isSecureRequest(request: Request): boolean {
  return new URL(request.url).protocol === "https:";
}

/** 本番は __Host- プレフィックス。http のローカル開発では Secure を付けられないため別名にする。 */
export function sessionCookieName(request: Request): string {
  return isSecureRequest(request) ? SESSION_COOKIE : SESSION_COOKIE_DEV;
}

export async function hashToken(env: Env, token: string): Promise<string> {
  return sha256Hex(`${env.SESSION_PEPPER ?? "development"}:${token}`);
}

export function sessionCookie(
  request: Request,
  token: string,
  maxAgeSeconds = ABSOLUTE_DAYS * 86_400,
): string {
  const secure = isSecureRequest(request) ? "Secure; " : "";
  return `${sessionCookieName(request)}=${token}; Path=/; HttpOnly; ${secure}SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function clearedSessionCookie(request: Request): string {
  const secure = isSecureRequest(request) ? "Secure; " : "";
  return `${sessionCookieName(request)}=; Path=/; HttpOnly; ${secure}SameSite=Lax; Max-Age=0`;
}

export async function issueSession(
  env: Env,
  userId: string,
  request: Request,
): Promise<{ token: string; cookie: string }> {
  const token = randomToken(32);
  const tokenHash = await hashToken(env, token);
  const now = nowIso();

  await insertSession(env, {
    id: ulid(),
    userId,
    tokenHash,
    idleExpiresAt: isoPlusDays(IDLE_DAYS),
    absoluteExpiresAt: isoPlusDays(ABSOLUTE_DAYS),
    ipHash: await hashHeader(env, request.headers.get("cf-connecting-ip")),
    uaHash: await hashHeader(env, request.headers.get("user-agent")),
    now,
  });

  return { token, cookie: sessionCookie(request, token) };
}

async function hashHeader(env: Env, value: string | null): Promise<string | null> {
  if (!value) return null;
  return sha256Hex(`${env.SESSION_PEPPER ?? "development"}:${value}`);
}

export interface ResolvedSession {
  user: AuthUser;
  sessionId: string;
}

export async function resolveSession(request: Request, env: Env): Promise<ResolvedSession | null> {
  const cookies = parseCookies(request.headers.get("cookie"));
  const token =
    cookies[sessionCookieName(request)] ?? cookies[SESSION_COOKIE] ?? cookies[SESSION_COOKIE_DEV];
  if (!token) return null;

  const tokenHash = await hashToken(env, token);
  const row = await findSessionByTokenHash(env, tokenHash);
  if (!row || row.revoked_at !== null) return null;

  const now = Date.now();
  if (new Date(row.absolute_expires_at).getTime() <= now) return null;
  if (new Date(row.idle_expires_at).getTime() <= now) return null;

  const user = await findUserById(env, row.user_id);
  if (!user || user.deleted_at !== null) return null;

  const museum = await findMuseumByOwner(env, user.id);

  if (now - new Date(row.last_seen_at).getTime() > TOUCH_INTERVAL_MS) {
    await touchSession(env, row.id, {
      lastSeenAt: new Date().toISOString(),
      idleExpiresAt: isoPlusDays(IDLE_DAYS),
    });
  }

  return {
    sessionId: row.id,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.display_name,
      locale: user.locale,
      museumId: museum?.id ?? null,
    },
  };
}

export async function revokeCurrentSession(env: Env, sessionId: string): Promise<void> {
  await revokeSession(env, sessionId, nowIso());
}