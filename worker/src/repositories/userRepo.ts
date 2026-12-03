import type { Env } from "../types";

export interface UserRow {
  id: string;
  email: string;
  display_name: string | null;
  locale: string;
  deleted_at: string | null;
}

export async function findUserByProvider(
  env: Env,
  provider: string,
  providerUserId: string,
): Promise<{ id: string } | null> {
  return env.DB.prepare(
    "SELECT id FROM users WHERE auth_provider = ? AND provider_user_id = ?",
  )
    .bind(provider, providerUserId)
    .first<{ id: string }>();
}

export async function findUserById(env: Env, id: string): Promise<UserRow | null> {
  return env.DB.prepare(
    "SELECT id, email, display_name, locale, deleted_at FROM users WHERE id = ?",
  )
    .bind(id)
    .first<UserRow>();
}

export async function createUser(
  env: Env,
  input: {
    id: string;
    provider: string;
    providerUserId: string;
    email: string;
    emailNormalized: string;
    displayName: string | null;
    now: string;
  },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO users (id, auth_provider, provider_user_id, email, email_normalized, display_name, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      input.id,
      input.provider,
      input.providerUserId,
      input.email,
      input.emailNormalized,
      input.displayName,
      input.now,
      input.now,
    )
    .run();
}

export async function restoreUser(env: Env, id: string, now: string): Promise<void> {
  await env.DB.prepare("UPDATE users SET deleted_at = NULL, updated_at = ? WHERE id = ?")
    .bind(now, id)
    .run();
}

export async function updateUserProfile(
  env: Env,
  id: string,
  input: { displayName: string | null; now: string },
): Promise<void> {
  await env.DB.prepare("UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?")
    .bind(input.displayName, input.now, id)
    .run();
}