import type { Env } from "../types";

export interface SessionRow {
  id: string;
  user_id: string;
  last_seen_at: string;
  idle_expires_at: string;
  absolute_expires_at: string;
  revoked_at: string | null;
}

export async function insertSession(
  env: Env,
  input: {
    id: string;
    userId: string;
    tokenHash: string;
    idleExpiresAt: string;
    absoluteExpiresAt: string;
    ipHash: string | null;
    uaHash: string | null;
    now: string;
  },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, created_at, last_seen_at, idle_expires_at, absolute_expires_at, ip_hash, ua_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      input.id,
      input.userId,
      input.tokenHash,
      input.now,
      input.now,
      input.idleExpiresAt,
      input.absoluteExpiresAt,
      input.ipHash,
      input.uaHash,
    )
    .run();
}

export async function findSessionByTokenHash(env: Env, tokenHash: string): Promise<SessionRow | null> {
  return env.DB.prepare(
    `SELECT id, user_id, last_seen_at, idle_expires_at, absolute_expires_at, revoked_at
       FROM sessions WHERE token_hash = ?`,
  )
    .bind(tokenHash)
    .first<SessionRow>();
}

export async function touchSession(
  env: Env,
  id: string,
  input: { lastSeenAt: string; idleExpiresAt: string },
): Promise<void> {
  await env.DB.prepare("UPDATE sessions SET last_seen_at = ?, idle_expires_at = ? WHERE id = ?")
    .bind(input.lastSeenAt, input.idleExpiresAt, id)
    .run();
}

export async function revokeSession(env: Env, id: string, now: string): Promise<void> {
  await env.DB.prepare("UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL")
    .bind(now, id)
    .run();
}

export async function revokeAllSessions(env: Env, userId: string, now: string): Promise<void> {
  await env.DB.prepare(
    "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL",
  )
    .bind(now, userId)
    .run();
}