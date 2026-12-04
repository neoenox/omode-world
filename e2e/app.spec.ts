import { expect, test } from "@playwright/test";
import {
  createChild,
  createMemory,
  deleteMemoryByTitle,
  devLogin,
  ensureSeed,
  TINY_PNG,
  trashMemory,
  waitForApi,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await waitForApi(page);
});

test("未ログインでトップを開くとログイン画面へ移動する", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/");

  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("家族の記録が、")).toBeVisible();
  await expect(page.getByText("Google ログインは未設定です")).toBeVisible();
});

test("開発用ログインで世界に入れる", async ({ page }) => {
  await devLogin(page);

  await expect(page.getByText("最近の記録")).toBeVisible();
  await expect(page.getByText("世界のもの")).toBeVisible();
});

test("写真つきの記録を登録すると、ホームと詳細に反映される", async ({ page }) => {
  await devLogin(page);
  const title = `E2E テスト ${Date.now()}`;
  const sheet = page.locator("article");

  try {
    await page.goto("/exhibits/new");
    await expect(page.getByRole("heading", { name: "記録を追加する" })).toBeVisible();

    await page.setInputFiles('input[accept="image/*"]', {
      name: "e2e.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await page.fill("#title", title);
    await page.getByRole("button", { name: "保存する" }).click();

    await expect(page).toHaveURL("http://localhost:5180/");
    await expect(page.getByRole("button", { name: new RegExp(title) })).toBeVisible();

    await page.getByRole("button", { name: new RegExp(title) }).click();
    await expect(sheet.getByRole("heading", { name: title })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(sheet.getByRole("heading", { name: title })).toBeHidden();
  } finally {
    await deleteMemoryByTitle(page, title);
  }
});

test("世界を切り替えて、展示物をクリックで開ける", async ({ page }) => {
  await devLogin(page);
  await ensureSeed(page);
  await page.goto("/world?mode=gallery");

  await expect(page.getByText("鑑賞モード")).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(2500);

  // アートタウンが開放済みならそちら、未開放ならマイホームで確認する
  const artTown = page.getByRole("button", { name: "アートタウン" });
  const areaKey = (await artTown.isEnabled()) ? "art_town" : "home";
  if (areaKey === "art_town") {
    await artTown.click();
    await page.waitForTimeout(2000);
  }

  const target = await page.evaluate(async (area) => {
    const world = (await fetch("/api/world", { credentials: "same-origin" }).then((r) => r.json())) as {
      objects: Array<{ objectType: string; areaKey: string; x: number; y: number; z: number; memory: unknown }>;
    };
    const object = world.objects.find(
      (entry) => entry.memory && entry.objectType === "framed_art" && entry.areaKey === area,
    );
    if (!object) return null;
    const project = (window as unknown as { __worldProbe?: (x: number, y: number, z: number) => number[] })
      .__worldProbe;
    if (!project) return null;
    const [x, y] = project(object.x, object.y, object.z);
    return { x: Math.round(x), y: Math.round(y) };
  }, areaKey);

  expect(target, `${areaKey} の作品が見つかりません`).not.toBeNull();
  if (!target) return;

  expect(target.x).toBeGreaterThan(20);
  expect(target.x).toBeLessThan(1900);
  expect(target.y).toBeGreaterThan(180);
  expect(target.y).toBeLessThan(820);

  await page.mouse.click(target.x, target.y);
  await expect(page.locator("article").getByRole("heading")).toBeVisible();
});

test("成長年表と設定が表示される", async ({ page }) => {
  await devLogin(page);

  await page.goto("/timeline");
  await expect(page.getByRole("heading", { name: "成長年表" })).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByText("ストレージ使用量")).toBeVisible();
  await expect(page.getByRole("button", { name: "バックアップを書き出す" })).toBeVisible();
});

test("バックアップのマニフェストを取得できる", async ({ page }) => {
  await devLogin(page);

  const response = await page.request.get("/api/backup/manifest");
  expect(response.ok()).toBeTruthy();
  const manifest = (await response.json()) as {
    formatVersion: number;
    memories: unknown[];
    children: unknown[];
  };

  expect(manifest.formatVersion).toBe(1);
  expect(Array.isArray(manifest.memories)).toBeTruthy();
  expect(Array.isArray(manifest.children)).toBeTruthy();
});


test("削除した記録をごみ箱から元に戻せる", async ({ page }) => {
  await devLogin(page);
  const title = `E2E ごみ箱 ${Date.now()}`;
  let id: string | null = null;

  try {
    id = await createMemory(page, { title });
    await trashMemory(page, id);

    await page.goto("/exhibits/trash");
    await expect(page.getByRole("heading", { name: "ごみ箱" })).toBeVisible();

    const row = page.locator("li", { hasText: title });
    await expect(row).toBeVisible();
    await expect(row.getByText(/あと30日/)).toBeVisible();

    await row.getByRole("button", { name: "元に戻す" }).click();
    await expect(row).toBeHidden();

    // 一覧に戻り、世界にも再び並んでいる
    const list = (await (await page.request.get("/api/exhibits?limit=100")).json()) as {
      items: Array<{ id: string }>;
    };
    expect(list.items.some((item) => item.id === id)).toBeTruthy();

    const world = (await (await page.request.get("/api/world")).json()) as {
      objects: Array<{ memory: { id: string } | null }>;
    };
    expect(world.objects.some((object) => object.memory?.id === id)).toBeTruthy();

    const trashAfter = (await (await page.request.get("/api/exhibits/deleted")).json()) as {
      items: Array<{ id: string }>;
    };
    expect(trashAfter.items.some((item) => item.id === id)).toBeFalsy();
  } finally {
    if (id) {
      await deleteMemoryByTitle(page, title);
      await page.request.delete(`/api/exhibits/${id}`).catch(() => null);
    }
  }
});

test("子供を追加・編集・削除できる", async ({ page }) => {
  await devLogin(page);
  const name = `E2E こども ${Date.now()}`;
  const renamed = `${name} 改`;
  let id: string | null = null;

  try {
    id = await createChild(page, name, "2021-05-05");

    await page.goto("/settings");
    await expect(page.getByText(name, { exact: true })).toBeVisible();

    // 編集
    const row = page.locator("li", { hasText: name });
    await row.getByRole("button", { name: "編集" }).click();
    const nameInput = page.locator("input[id^='child-name-']");
    await nameInput.fill(renamed);
    await page.getByRole("button", { name: "保存する" }).last().click();
    await expect(page.getByText(renamed, { exact: true })).toBeVisible();

    // 削除（確認 → 実行）
    const renamedRow = page.locator("li", { hasText: renamed });
    await renamedRow.getByRole("button", { name: "削除" }).click();
    await renamedRow.getByRole("button", { name: "本当に削除" }).click();
    await expect(page.getByText(renamed, { exact: true })).toBeHidden();

    const children = (await (await page.request.get("/api/children")).json()) as {
      items: Array<{ id: string }>;
    };
    expect(children.items.some((child) => child.id === id)).toBeFalsy();
    id = null;
  } finally {
    if (id) await page.request.delete(`/api/children/${id}`).catch(() => null);
  }
});
test.describe("スマートフォン", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("下部ナビがあり、世界は鑑賞モードになる", async ({ page }) => {
    await devLogin(page);

    await expect(page.getByRole("navigation", { name: "メインナビゲーション" })).toBeVisible();

    await page.goto("/world");
    await expect(page.getByText("鑑賞モード")).toBeVisible();
    await expect(page.locator("canvas")).toBeVisible();
  });
});