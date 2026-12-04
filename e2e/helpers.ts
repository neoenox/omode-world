import { expect, type Page } from "@playwright/test";

/** 開発用ログイン（Google OAuth の資格情報なしで動かす）。 */
export async function devLogin(page: Page): Promise<void> {
  const response = await page.request.post("/api/auth/dev-login");
  expect(response.ok(), "dev-login が失敗しました（ALLOW_DEV_LOGIN を確認）").toBeTruthy();
  await page.goto("/");
  await expect(page.getByText("世界に入る")).toBeVisible();
}

/** API が起動するまで待つ。 */
export async function waitForApi(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        const response = await page.request.get("/api/health");
        return response.status();
      },
      { timeout: 60_000, intervals: [500, 1000, 2000] },
    )
    .toBe(200);
}

/** タイトルで記録を探して論理削除する（テストデータの後始末）。 */
export async function deleteMemoryByTitle(page: Page, title: string): Promise<void> {
  const response = await page.request.get("/api/exhibits?limit=100");
  const list = (await response.json()) as { items: Array<{ id: string; title: string }> };
  const item = list.items.find((entry) => entry.title === title);
  if (!item) return;

  const detailResponse = await page.request.get(`/api/exhibits/${item.id}`);
  const detail = (await detailResponse.json()) as { version: number };

  await page.request.delete(`/api/exhibits/${item.id}`, {
    headers: { "if-match": `"v${detail.version}"` },
  });
}

/** 3D確認用のサンプル記録を用意する（既にあれば何もしない）。 */
export async function ensureSeed(page: Page): Promise<void> {
  const response = await page.request.post("/api/dev/seed-exhibits", { data: {} });
  expect(response.ok(), "サンプル記録の作成に失敗しました").toBeTruthy();
}

/** 1x1 の PNG（アップロード用）。 */
export const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
/** ULID を生成する（API がクライアント採番を要求するため）。 */
export function newUlid(): string {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const encode = (value: number, length: number) => {
    let out = "";
    for (let i = length - 1; i >= 0; i -= 1) {
      out = alphabet[value % 32] + out;
      value = Math.floor(value / 32);
    }
    return out;
  };
  const time = Date.now().toString(2).padStart(48, "0");
  const timePart = alphabet[Number.parseInt(time.slice(0, 10), 2)] + encode(Number.parseInt(time.slice(10), 2), 9);
  let randomPart = "";
  for (let i = 0; i < 16; i += 1) {
    randomPart += alphabet[Math.floor(Math.random() * 32)];
  }
  return timePart + randomPart;
}

/** 記録を1件つくる（画像なし）。 */
export async function createMemory(
  page: Page,
  input: { title: string; categoryKey?: string; eventDate?: string },
): Promise<string> {
  const response = await page.request.post("/api/exhibits", {
    data: {
      id: newUlid(),
      title: input.title,
      categoryKey: input.categoryKey ?? "memory",
      eventDate: input.eventDate ?? "2026-01-01",
    },
  });
  expect(response.ok(), `記録の作成に失敗しました: ${response.status()}`).toBeTruthy();
  const body = (await response.json()) as { exhibit: { id: string } };
  return body.exhibit.id;
}

/** 記録を削除する（ごみ箱へ移動）。 */
export async function trashMemory(page: Page, id: string): Promise<void> {
  const detail = await page.request.get(`/api/exhibits/${id}`);
  const body = (await detail.json()) as { version: number };
  const response = await page.request.delete(`/api/exhibits/${id}`, {
    headers: { "if-match": `"v${body.version}"` },
  });
  expect(response.ok(), "記録の削除に失敗しました").toBeTruthy();
}

/** 子供を1人つくる。 */
export async function createChild(page: Page, displayName: string, birthDate: string): Promise<string> {
  const response = await page.request.post("/api/children", { data: { displayName, birthDate } });
  expect(response.ok(), "子供の作成に失敗しました").toBeTruthy();
  const body = (await response.json()) as { id: string };
  return body.id;
}
