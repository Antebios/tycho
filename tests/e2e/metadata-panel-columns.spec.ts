import { test, expect, Page } from "@playwright/test";
import { openSettings } from "./helpers/settings";

/**
 * MVP2 Phase 7: Metadata Panel (§6) + Extra File List Columns (§19).
 * Minimal self-contained Tauri mock covering `list_directory` (with the
 * new created/accessed/readonly/attributes fields) and the new
 * `compute_path_metadata`/`cancel_path_metadata` commands.
 */
async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    const files = [
      {
        name: "docs",
        path: "/docs",
        isDirectory: true,
        size: 0,
        modified: 1700000000,
        created: 1690000000,
        accessed: 1710000000,
        readonly: false,
        attributes: "drwxr-xr-x",
      },
      {
        name: "notes.txt",
        path: "/notes.txt",
        isDirectory: false,
        size: 4096,
        modified: 1700000100,
        created: 1690000100,
        accessed: 1710000100,
        readonly: true,
        attributes: "-rw-r--r--",
      },
    ];

    let metadataDelay = 0;
    const cancelled = new Set<string>();

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "list_directory") {
        return { path: args?.path ?? "/", entries: files };
      }

      if (cmd === "compute_path_metadata") {
        const requestId = args?.requestId as string;
        if (metadataDelay > 0) {
          await new Promise((resolve) => setTimeout(resolve, metadataDelay));
        }
        const wasCancelled = cancelled.has(requestId);
        cancelled.delete(requestId);
        return {
          totalSize: 123456,
          fileCount: 3,
          dirCount: 1,
          cancelled: wasCancelled,
        };
      }

      if (cmd === "cancel_path_metadata") {
        cancelled.add(args?.requestId as string);
        return null;
      }

      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
    (window as any).__setMetadataDelay = (ms: number) => {
      metadataDelay = ms;
    };
  });
}

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(2);
});

test("Details panel shows file metadata for a single selection", async ({
  page,
}) => {
  // Open the Details panel first, then select — switching activity-bar
  // modules after a selection is made can reset the file list selection
  // (see docs/STATUS.md "known issue: activity-bar module switch clears
  // file-list selection"), so tests must select the row last.
  await page.locator('.activity-btn[aria-label="Details"]').click();
  await page
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "notes.txt" })
    .click();

  const details = page.locator(".details-panel");
  await expect(details).toBeVisible();
  await expect(details).toContainText("notes.txt");
  await expect(details).toContainText("/notes.txt");
  await expect(details).toContainText("4.0 KB");
  await expect(details).toContainText("-rw-r--r--");
});

test("Attributes column renders native display attributes", async ({ page }) => {
  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog.getByRole("button", { name: "File List Columns" }).click();
  await dialog.getByRole("checkbox", { name: "Attributes" }).check();
  await dialog.locator(".settings-dialog-close").click({ force: true });

  await page.getByRole("button", { name: "New primary tab" }).click();
  await expect(page.locator("thead th", { hasText: "Attributes" })).toBeVisible();
  await expect(
    page
      .locator("tbody [data-file-entry]")
      .filter({ hasText: "notes.txt" })
      .locator(".file-list-cell-attributes"),
  ).toHaveText("-rw-r--r--");
});

test("Details panel computes and cancels folder size", async ({ page }) => {
  await page.evaluate(() => (window as any).__setMetadataDelay(300));

  await page.locator('.activity-btn[aria-label="Details"]').click();
  await page
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "docs" })
    .click();

  const details = page.locator(".details-panel");
  await details
    .locator(".details-panel-calc-btn", { hasText: "Calculate Size" })
    .click();

  await expect(details.locator(".details-panel-calculating")).toBeVisible();
  await details.locator(".details-panel-cancel-btn").click();

  await expect(details).toContainText("cancelled — partial result", {
    timeout: 5000,
  });
});

test("Properties context menu entry opens the Details panel", async ({
  page,
}) => {
  const row = page
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "notes.txt" });
  await row.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 280,
    clientY: 220,
  });

  await page
    .locator(".tree-context-menu:visible [role='menuitem']", {
      hasText: "Properties",
    })
    .click({ force: true });

  await expect(page.locator(".details-panel")).toBeVisible();
  await expect(page.locator(".details-panel")).toContainText("notes.txt");
});

test("Settings > File List Columns toggles a column on/off", async ({
  page,
}) => {
  await page.getByTitle("Split vertically").click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(primary.locator(".file-list-table")).toBeVisible();
  await expect(secondary.locator(".file-list-table")).toBeVisible();

  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "File List Columns" }).click();
  await dialog.getByRole("checkbox", { name: "Created" }).check();
  await expect(
    primary.locator("thead th", { hasText: "Created" }),
  ).toBeVisible();
  await expect(
    secondary.locator("thead th", { hasText: "Created" }),
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Move Created up" }).click();
  // Widen after the reorder: both tables should recover the full configured
  // sequence, including fields that were tucked at the original split width.
  await page.setViewportSize({ width: 2100, height: 900 });
  await expect(
    primary.locator(".file-list-table:visible thead th"),
  ).toHaveText([/^Name/, "Type", "Modified", "Created", "Size"]);
  await expect(
    secondary.locator(".file-list-table:visible thead th"),
  ).toHaveText([/^Name/, "Type", "Modified", "Created", "Size"]);

  await dialog.getByText("Reset to Defaults").click();
  await dialog.locator(".settings-dialog-close").click({ force: true });
  await expect(dialog).toBeHidden();

  await expect(
    primary.locator("thead th", { hasText: "Created" }),
  ).toBeHidden();
  await expect(
    secondary.locator("thead th", { hasText: "Created" }),
  ).toBeHidden();
});
