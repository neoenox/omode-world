import type { AuthUser, Ctx } from "../types";

export const PROBLEM_TITLES: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  409: "Conflict",
  413: "Payload Too Large",
  415: "Unsupported Media Type",
  422: "Unprocessable Entity",
  428: "Precondition Required",
  429: "Too Many Requests",
  500: "Internal Server Error",
  501: "Not Implemented",
};

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly extra: Record<string, unknown> | undefined;

  constructor(status: number, code: string, detail: string, extra?: Record<string, unknown>) {
    super(detail);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.extra = extra;
  }
}

export function json(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { ...init, headers });
}

export function problem(
  status: number,
  code: string,
  detail: string,
  requestId: string,
  extra?: Record<string, unknown>,
): Response {
  const body = {
    type: `https://museum.example.com/errors/${code.toLowerCase()}`,
    title: PROBLEM_TITLES[status] ?? "Error",
    status,
    code,
    detail,
    requestId,
    ...(extra ?? {}),
  };
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/problem+json; charset=utf-8" },
  });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "BAD_REQUEST", "リクエストボディが不正なJSONです");
  }
}

/** If-Match: "v7" からバージョン番号を取り出す。 */
export function requireIfMatch(ctx: Ctx): number {
  const header = ctx.request.headers.get("if-match");
  if (!header) {
    throw new HttpError(428, "PRECONDITION_REQUIRED", "If-Match ヘッダが必要です");
  }
  const match = /^"?v?(\d+)"?$/.exec(header.trim());
  if (!match) {
    throw new HttpError(400, "BAD_REQUEST", "If-Match の形式が不正です");
  }
  return Number(match[1]);
}

export function requireUser(ctx: Ctx): AuthUser {
  if (!ctx.user) {
    throw new HttpError(401, "AUTH_REQUIRED", "ログインが必要です");
  }
  return ctx.user;
}

export function requireMuseum(ctx: Ctx): { user: AuthUser; museumId: string } {
  const user = requireUser(ctx);
  if (!user.museumId) {
    throw new HttpError(409, "MUSEUM_REQUIRED", "博物館がまだ作成されていません");
  }
  return { user, museumId: user.museumId };
}