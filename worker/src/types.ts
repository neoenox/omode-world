export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  ENVIRONMENT: string;
  APP_ORIGIN: string;
  ALLOW_DEV_LOGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_PEPPER?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  locale: string;
  museumId: string | null;
}

export interface Ctx {
  request: Request;
  env: Env;
  url: URL;
  params: Record<string, string>;
  requestId: string;
  user: AuthUser | null;
  sessionId: string | null;
}