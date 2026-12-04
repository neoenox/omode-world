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