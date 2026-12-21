import { test, expect } from "@playwright/test";

// RO-17: one command opens every main screen and fails on an uncaught error.
// Development-only (decision 0009); run with `npm run test:browser`, not
// `npm test`. Tags follow the board's testing scope: @build for the harness.
test.describe("@build browser smoke", () => {
  let errors = [];

  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on("pageerror", (err) => errors.push(err.message || String(err)));
    await page.goto("/");
  });

  test.afterEach(() => {
    expect(errors, `uncaught errors:\n${errors.join("\n")}`).toEqual([]);
  });

  test("@build the feed loads with no uncaught error", async ({ page }) => {
    await expect(page.locator("#feed")).toBeVisible();
    // The feed always renders a card (a message card on an empty install).
    await expect(page.locator("#feed .card").first()).toBeVisible();
  });

  test("@build the notes screen loads with no uncaught error", async ({ page }) => {
    await page.locator("#tab-notes").click();
    await expect(page.locator("#notes")).toBeVisible();
  });

  test("@build the shelf loads with no uncaught error", async ({ page }) => {
    await page.locator("#tab-shelf").click();
    await expect(page.locator("#shelf")).toBeVisible();
  });

  test("@build the writer opens with no uncaught error", async ({ page }) => {
    await page.locator("#write-btn").click();
    await expect(page.locator("#writer-canvas")).toBeVisible();
  });

  test("@build Settings opens with no uncaught error", async ({ page }) => {
    await page.locator("#settings-btn").click();
    await expect(page.locator("#settings-sheet")).toBeVisible();
  });

  test("@build a note opens in the reader with no uncaught error", async ({ page }) => {
    // Write a note on this device, then open it from Notes.
    await page.locator("#write-btn").click();
    await expect(page.locator("#writer-canvas")).toBeVisible();
    await page.locator("#writer-title").fill("RO-17 smoke note");
    await page.locator("#writer-body").fill("Written by the RO-17 browser smoke test.");
    await page.locator("#writer-done").click();
    await expect(page.locator("#writer-canvas")).toBeHidden();

    await page.locator("#tab-notes").click();
    const row = page.locator("#notes .note-row").first();
    await expect(row).toBeVisible();
    await row.click();
    await expect(page.locator(".reader")).toBeVisible();
  });
});
