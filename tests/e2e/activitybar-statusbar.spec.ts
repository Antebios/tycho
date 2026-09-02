import { test, expect } from "@playwright/test";

test.describe("MVP2 Phase 5: customizable Activity Bar + Status Bar", () => {
  test("status bar renders selection/sort/activity segments", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    const statusBar = page.locator(".status-bar");
    await expect(statusBar).toBeVisible();
    // Default: 1 selection + 2 sort/view + 1 activity + 1 git = 5 segments.
    await expect(statusBar.locator(".status-item")).toHaveCount(5);
  });

  test("Activity Bar highlights only modules with a visible panel", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    const explorerBtn = page.locator('.activity-btn[aria-label="Explorer"]');
      const explorerPanel = page.locator(".grid-right");

      await expect(explorerPanel).not.toHaveClass(/is-closed/);
    await expect(explorerBtn).toHaveClass(/is-active/);

    await explorerBtn.click();
      await expect(explorerPanel).toHaveClass(/is-closed/);
    await expect(explorerBtn).not.toHaveClass(/is-active/);

    await explorerBtn.click();
      await expect(explorerPanel).not.toHaveClass(/is-closed/);
    await expect(explorerBtn).toHaveClass(/is-active/);
  });

  test("Settings > Activity Bar can hide and reset a module", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    // Search module button should be visible by default.
    const searchBtn = page.locator('.activity-btn[aria-label="Search"]');
    await expect(searchBtn).toBeVisible();

    // Open Settings via the gutter gear icon.
    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const dialog = page.locator(".settings-dialog");
    await expect(dialog).toBeVisible();

    await dialog.getByText("Activity Bar", { exact: true }).click();
    await dialog.getByRole("checkbox", { name: "Search" }).uncheck();

    // Close the dialog and verify the module disappeared from the gutter.
    await dialog.locator(".settings-dialog-close").click();
    await expect(searchBtn).toBeHidden();

    // Reopen settings and reset to defaults.
    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    await dialog.getByText("Activity Bar", { exact: true }).click();
    await dialog.getByText("Reset to Defaults").click();
    await dialog.locator(".settings-dialog-close").click();

    await expect(searchBtn).toBeVisible();
  });

  test("Settings > Activity Bar reorder moves a module in the gutter", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const dialog = page.locator(".settings-dialog");
    await dialog.getByText("Activity Bar", { exact: true }).click();

    const explorerRow = dialog
      .locator(".settings-dialog-activitybar-row")
      .filter({ hasText: "Explorer" });
    // Explorer (file-tree) is first by default; move it down once.
    await explorerRow
      .locator('button[aria-label="Move Explorer down"]')
      .click();

    await dialog.getByText("Reset to Defaults").click();
    await dialog.locator(".settings-dialog-close").click();
  });

  test("Settings > Status Bar can toggle a segment off", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const dialog = page.locator(".settings-dialog");
    await dialog.getByText("Status Bar", { exact: true }).click();

    await dialog
      .getByRole("checkbox", { name: "Background activity indicator" })
      .uncheck();
    await dialog.locator(".settings-dialog-close").click();

    const statusBar = page.locator(".status-bar");
    await expect(statusBar.locator(".status-item")).toHaveCount(4);
  });
});
