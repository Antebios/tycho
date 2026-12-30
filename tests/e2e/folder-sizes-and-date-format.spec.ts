import { expect, test, type Page } from "@playwright/test";
import { openSettings } from "./helpers/settings";

/** Alpha UX R17: on-demand folder sizes and the Date format setting. */
async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    const modified = Math.floor(new Date("2026-03-04T05:06:00").getTime() / 1000);
    const entry = (name: string, isDirectory: boolean) => ({
      name,
      path: `/work/${name}`,
      isDirectory,
      hidden: false,
      size: isDirectory ? 0 : 2048,
      modified,
      created: modified,
      accessed: modified,
      readonly: false,
    });
    (window as any).__sizeRequests = [];
    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "list_directory") {
        return { path: args?.path ?? "/work", entries: [entry("albums", true), entry("notes.txt", false)] };
      }
      if (cmd === "compute_path_metadata") {
        (window as any).__sizeRequests.push(args.path);
        return { totalSize: 5 * 1024 * 1024, fileCount: 3, dirCount: 1, cancelled: false };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };
    (window as any).__TAURI_INTERNALS__ = { invoke, metadata: { currentWindow: { label: "main" } } };
  });
}

const row = (page: Page, name: string) =>
  page.locator('[data-pane="primary"] tbody [data-file-entry]').filter({ hasText: name });

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(row(page, "albums")).toBeVisible();
});

test("Calculate Folder Sizes fills the Size column for folders", async ({ page }) => {
  await expect(row(page, "albums").locator(".file-list-cell-size")).toHaveText("—");

  await page.getByRole("button", { name: "View", exact: true }).click();
  const menu = page.locator('.dropdown-menu[aria-label="View menu"]');
  await menu.getByRole("menuitem", { name: "File View" }).click();
  await menu.getByRole("menuitem", { name: "Calculate Folder Sizes" }).click();

  await expect(row(page, "albums").locator(".file-list-cell-size")).toHaveText("5.0 MB");
  await expect(row(page, "notes.txt").locator(".file-list-cell-size")).toHaveText("2.0 KB");
  expect(await page.evaluate(() => (window as any).__sizeRequests)).toEqual(["/work/albums"]);
});

test("the folder context menu calculates that folder's size", async ({ page }) => {
  await row(page, "albums").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Calculate Size" }).click();
  await expect(row(page, "albums").locator(".file-list-cell-size")).toHaveText("5.0 MB");
});

test("Date format switches Modified between Locale and ISO", async ({ page }) => {
  const modifiedCell = row(page, "notes.txt").locator(".file-list-cell-modified");
  await expect(modifiedCell).toContainText("2026");
  await expect(modifiedCell).not.toHaveText("2026-03-04 05:06");

  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog
    .locator(".settings-dialog-categories")
    .getByRole("button", { name: "File Lister", exact: true })
    .click();
  await dialog.getByRole("radiogroup", { name: "Date format" }).getByText("ISO").click();
  await dialog.getByRole("button", { name: "Close settings" }).click();

  await expect(modifiedCell).toHaveText("2026-03-04 05:06");
});

async function setFolderSizeMode(page: Page, label: string) {
  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog
    .locator(".settings-dialog-categories")
    .getByRole("button", { name: "File Lister", exact: true })
    .click();
  await dialog.getByRole("radiogroup", { name: "Folder sizes" }).getByText(label, { exact: true }).click();
  await dialog.getByRole("button", { name: "Close settings" }).click();
}

const sizeRequests = (page: Page) => page.evaluate(() => (window as any).__sizeRequests as string[]);

test("On request (default) does not calculate when a folder is selected", async ({ page }) => {
  await row(page, "albums").click();
  await page.waitForTimeout(800);
  expect(await sizeRequests(page)).toEqual([]);
  await expect(row(page, "albums").locator(".file-list-cell-size")).toHaveText("—");
});

test("When selected calculates the selected folder once the selection settles", async ({ page }) => {
  await setFolderSizeMode(page, "When selected");
  await row(page, "notes.txt").click();
  await page.keyboard.press("ArrowUp");
  await expect(row(page, "albums").locator(".file-list-cell-size")).toHaveText("5.0 MB");
  expect(await sizeRequests(page)).toEqual(["/work/albums"]);

  await row(page, "notes.txt").click();
  await row(page, "albums").click();
  await page.waitForTimeout(800);
  expect(await sizeRequests(page)).toEqual(["/work/albums"]);
});

test("When selected or hovered calculates a folder the pointer rests on", async ({ page }) => {
  await setFolderSizeMode(page, "When selected or hovered");
  await row(page, "albums").locator(".file-list-cell-modified").hover();
  await expect(row(page, "albums").locator(".file-list-cell-size")).toHaveText("5.0 MB");
  expect(await sizeRequests(page)).toEqual(["/work/albums"]);
});
