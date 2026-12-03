import type { Env } from "../types";
import { base64UrlEncode, parseCookies, randomToken } from "../lib/crypto";

/** PKCE の code_challenge = BASE64URL(SHA256(verifier)) */
export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64UrlEncode(new Uint8Array(digest));
}

export const OAUTH_STATE_COOKIE = "__Host-oauth_state";
export const OAUTH_STATE_COOKIE_DEV = "oauth_state";

export function stateCookieName(request: Request): string {
  return new URL(request.url).protocol === "https:" ? OAUTH_STATE_COOKIE : OAUTH_STATE_COOKIE_DEV;
}

export interface OAuthStatePayload {
  state: string;
  verifier: string;
  nonce: string;
}

export function redirectUri(env: Env): string {
  return `${env.APP_ORIGIN}/api/auth/callback`;
}

export async function buildAuthorizationUrl(env: Env, payload: OAuthStatePayload): Promise<string> {
  const challenge = await pkceChallenge(payload.verifier);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.GOOGLE_CLIENT_ID ?? "");
  url.searchParams.set("redirect_uri", redirectUri(env));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", payload.state);
  url.searchParams.set("nonce", payload.nonce);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export function newStatePayload(): OAuthStatePayload {
  return { state: randomToken(32), verifier: randomToken(32), nonce: randomToken(16) };
}

export function encodeStateCookie(payload: OAuthStatePayload): string {
  return base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
}

export function readStateCookie(request: Request): OAuthStatePayload | null {
  const cookies = parseCookies(request.headers.get("cookie"));
  const raw = cookies[stateCookieName(request)] ?? cookies[OAUTH_STATE_COOKIE] ?? cookies[OAUTH_STATE_COOKIE_DEV];
  if (!raw) return null;
  try {
    const binary = atob(raw.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(raw.length / 4) * 4, "="));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as OAuthStatePayload;
    if (!parsed.state || !parsed.verifier || !parsed.nonce) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function stateCookie(request: Request, value: string, maxAgeSeconds = 600): string {
  const secure = new URL(request.url).protocol === "https:" ? "Secure; " : "";
  return `${stateCookieName(request)}=${value}; Path=/; HttpOnly; ${secure}SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function clearedStateCookie(request: Request): string {
  const secure = new URL(request.url).protocol === "https:" ? "Secure; " : "";
  return `${stateCookieName(request)}=; Path=/; HttpOnly; ${secure}SameSite=Lax; Max-Age=0`;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
}

/**
 * 認可コードをトークンエンドポイントへ直接交換する。ブラウザを経由しないため、
 * OIDC Core 3.1.3.7 に従い TLS サーバー検証をもって発行者を確認し、
 * 署名検証の代わりに iss / aud / exp / nonce を検証する。
 */
export async function exchangeCode(
  env: Env,
  input: { code: string; verifier: string; nonce: string },
): Promise<GoogleProfile> {
  const body = new URLSearchParams({
    code: input.code,
    client_id: env.GOOGLE_CLIENT_ID ?? "",
    client_secret: env.GOOGLE_CLIENT_SECRET ?? "",
    redirect_uri: redirectUri(env),
    grant_type: "authorization_code",
    code_verifier: input.verifier,
  });

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!response.ok) {
    throw new Error(`token exchange failed: ${response.status}`);
  }

  const tokens = (await response.json()) as { id_token?: string };
  if (!tokens.id_token) throw new Error("id_token missing");

  const claims = decodeJwtPayload(tokens.id_token);
  const clientId = env.GOOGLE_CLIENT_ID ?? "";

  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") {
    throw new Error("invalid issuer");
  }
  if (claims.aud !== clientId) throw new Error("invalid audience");
  if (typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now()) {
    throw new Error("token expired");
  }
  if (input.nonce && claims.nonce !== input.nonce) throw new Error("nonce mismatch");
  if (claims.email_verified !== true) throw new Error("email not verified");

  return {
    sub: String(claims.sub),
    email: String(claims.email),
    emailVerified: claims.email_verified === true,
    name: typeof claims.name === "string" ? claims.name : null,
  };
}

interface GoogleClaims {
  iss?: string;
  aud?: string;
  exp?: number;
  nonce?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

function decodeJwtPayload(token: string): GoogleClaims {
  const segment = token.split(".")[1];
  if (!segment) throw new Error("malformed id_token");
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(segment.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return JSON.parse(new TextDecoder().decode(bytes)) as GoogleClaims;
}