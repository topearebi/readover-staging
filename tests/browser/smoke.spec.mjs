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
    await settle(page);
  });

  // Wait for pending microtasks and two animation frames so a render callback
  // that throws is recorded before the error list is checked (RO-17 review).
  async function settle(page) {
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
  }

  test.afterEach(async ({ page }) => {
    await settle(page);
    expect(errors, `uncaught errors:\n${errors.join("\n")}`).toEqual([]);
  });

  test("the feed loads with no uncaught error", async ({ page }) => {
    // A card only renders once the library load and feed build finish.
    await expect(page.locator("#feed .card")).toBeVisible();
    await expect(page.locator("#feed .card .card-body")).toBeVisible();
  });

  test("the notes screen loads with no uncaught error", async ({ page }) => {
    await page.locator("#tab-notes").click();
    await expect(page.locator("#notes")).toBeVisible();
    // The toolbar renders after the notes list is built.
    await expect(page.locator("#notes .notes-bar")).toBeVisible();
  });

  test("the shelf loads with no uncaught error", async ({ page }) => {
    await page.locator("#tab-shelf").click();
    await expect(page.locator("#shelf")).toBeVisible();
    await expect(page.locator("#shelf .shelf-bar")).toBeVisible();
  });

  test("the writer opens with no uncaught error", async ({ page }) => {
    await page.locator("#write-btn").click();
    await expect(page.locator("#writer-canvas")).toBeVisible();
    await expect(page.locator("#writer-body")).toBeVisible();
  });

  test("Settings opens with no uncaught error", async ({ page }) => {
    await page.locator("#settings-btn").click();
    await expect(page.locator("#settings-sheet")).toBeVisible();
    await expect(page.locator("#tab-sources")).toBeVisible();
  });

  test("a note opens in the reader with no uncaught error", async ({ page }) => {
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
    await expect(page.locator(".reader .reader-bar")).toBeVisible();
  });

  // RO-57: an edit to an existing note autosaves on this device and is there
  // after a reload.
  test("@writer an edit to an existing note autosaves and survives a reload", async ({ page }) => {
    await page.locator("#write-btn").click();
    await expect(page.locator("#writer-canvas")).toBeVisible();
    await page.locator("#writer-title").fill("RO-57 autosave note");
    await page.locator("#writer-body").fill("Original text.");
    await page.locator("#writer-done").click();
    await expect(page.locator("#writer-canvas")).toBeHidden();

    // Open it and edit it in the writer.
    await page.locator("#tab-notes").click();
    const row = page.locator("#notes .note-row").first();
    await expect(row).toBeVisible();
    await row.click();
    await expect(page.locator(".reader")).toBeVisible();
    await page.locator("#reader-dock-edit").click();
    await expect(page.locator("#writer-canvas")).toBeVisible();

    await page.locator("#writer-body").fill("Edited text that must survive a reload.");
    // The autosave fires after a ~1s typing pause.
    await page.waitForTimeout(1500);

    await page.reload();
    await page.locator("#tab-notes").click();
    const rowAfter = page.locator("#notes .note-row").first();
    await expect(rowAfter).toBeVisible();
    await rowAfter.click();
    await expect(page.locator(".reader")).toBeVisible();
    await page.locator("#reader-dock-edit").click();
    await expect(page.locator("#writer-canvas")).toBeVisible();
    await expect(page.locator("#writer-body")).toHaveValue("Edited text that must survive a reload.");
  });

  // RO-76: a new note becomes a real note from the first typed character, and
  // the writer opens blank for the next one.
  test("@writer a new note exists from the first typed character", async ({ page }) => {
    await page.locator("#write-btn").click();
    await expect(page.locator("#writer-canvas")).toBeVisible();

    // Type the first character; the note is written on this device, no Done.
    await page.locator("#writer-body").fill("RO-76 note from the first character.");
    await page.waitForTimeout(1500);

    // Close without Done and check it is already a real note in Notes.
    await page.locator("#writer-back").click();
    await expect(page.locator("#writer-canvas")).toBeHidden();
    await page.locator("#tab-notes").click();
    await expect(page.locator("#notes .note-row").first()).toBeVisible();

    // The writer opens blank for the next new note.
    await page.locator("#write-btn").click();
    await expect(page.locator("#writer-canvas")).toBeVisible();
    await expect(page.locator("#writer-body")).toHaveValue("");
    await expect(page.locator("#writer-title")).toHaveValue("");
  });
});
