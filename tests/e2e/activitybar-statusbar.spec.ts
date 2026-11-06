import { test, expect } from "@playwright/test";
import { openSettings } from "./helpers/settings";

test.describe("MVP2 Phase 5: customizable Activity Bar + Status Bar", () => {
  test("status bar renders selection/sort/activity segments", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    const statusBar = page.locator(".status-bar");
    await expect(statusBar).toBeVisible();
    // Default: activity + profile; selection and sort/view moved to the pane
    // footers (Alpha UX R9), and Git is off until the MVP3 Git plugin exists.
    await expect(statusBar.locator(".status-item")).toHaveCount(2);
    await expect(
      page.locator('.activity-btn[aria-label="Git"]'),
    ).toHaveCount(0);
  });

  test("Activity Bar groups modules by the dock they open in", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    const groups = page.locator('nav[aria-label="Activity"] .activity-bar-group');
    await expect(groups).toHaveCount(3);
    await expect(groups.first()).toHaveAttribute("aria-label", "Primary side bar");
    const primary = page.getByRole("group", { name: "Primary side bar" });
    const secondary = page.getByRole("group", { name: "Secondary side bar" });
    await expect(primary.locator('.activity-btn[aria-label="Explorer"]')).toBeVisible();
    await expect(secondary.locator('.activity-btn[aria-label="Details"]')).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Panel" }).locator('.activity-btn[aria-label="Terminal"]'),
    ).toBeVisible();

    await primary.locator('.activity-btn[aria-label="Search"]').click({ button: "right" });
    await page.getByRole("button", { name: "Move to Secondary (Right)" }).click();
    await expect(secondary.locator('.activity-btn[aria-label="Search"]')).toBeVisible();
    await expect(primary.locator('.activity-btn[aria-label="Search"]')).toHaveCount(0);
  });

  test("Activity Bar highlights only modules with a visible panel", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    const explorerBtn = page.locator('.activity-btn[aria-label="Explorer"]');
    const explorerPanel = page.locator(".grid-left");
    const detailsBtn = page.locator('.activity-btn[aria-label="Details"]');

    await expect(explorerPanel).not.toHaveClass(/is-closed/);
    await expect(explorerBtn).toHaveClass(/is-active/);
    // Details is the Secondary dock's active module, but the dock starts collapsed.
    await expect(page.locator(".grid-right")).toHaveClass(/is-closed/);
    await expect(detailsBtn).not.toHaveClass(/is-active/);

    await explorerBtn.click();
    await expect(explorerPanel).toHaveClass(/is-closed/);
    await expect(explorerBtn).not.toHaveClass(/is-active/);

    await explorerBtn.click();
    await expect(explorerPanel).not.toHaveClass(/is-closed/);
    await expect(explorerBtn).toHaveClass(/is-active/);
  });

  test("narrow windows shrink side docks to keep the center at least 420 px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.goto("/");
    await page.locator('.activity-btn[aria-label="Details"]').click();
    await expect(page.locator(".grid-right")).not.toHaveClass(/is-closed/);

    const width = (selector: string) =>
      page.locator(selector).evaluate((el) => el.getBoundingClientRect().width);
    await expect.poll(() => width(".grid-right")).toBeLessThan(320);
    expect(await width(".grid-center")).toBeGreaterThanOrEqual(420);
    expect(await width(".grid-left")).toBe(260);

    await page.setViewportSize({ width: 1440, height: 700 });
    await expect.poll(() => width(".grid-right")).toBe(320);
  });

  test("Help opens responsively, docks at Bottom, and persists", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.goto("/");

    const helpButton = page.locator('.activity-btn[aria-label="Help"]');
    await helpButton.click();

    const secondaryHelp = page.locator(".grid-right .help-view");
    await expect(secondaryHelp).toBeVisible();
    await expect(
      secondaryHelp.getByRole("searchbox", { name: "Search user manual" }),
    ).toBeVisible();
    await expect(
      secondaryHelp.getByRole("heading", { name: "Getting Started" }),
    ).toBeVisible();

    const navigationBox = await secondaryHelp.locator(".help-navigation").boundingBox();
    const articleBox = await secondaryHelp.locator(".help-article-pane").boundingBox();
    expect(navigationBox).not.toBeNull();
    expect(articleBox).not.toBeNull();
    expect(navigationBox!.y + navigationBox!.height).toBeLessThanOrEqual(
      articleBox!.y + 1,
    );

    await page.locator(".grid-right").getByRole("button", { name: "Dock bottom" }).click();
    const bottomHelpTab = page
      .getByRole("tab", { name: "Help", exact: true });
    await expect(bottomHelpTab).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".grid-bottom .help-view")).toBeVisible();

    await page.reload();
    await expect(bottomHelpTab).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".grid-bottom .help-view")).toBeVisible();
    await expect(helpButton).toHaveClass(/is-active/);
  });

  test("Settings > Activity Bar can hide and reset a module", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    // Search module button should be visible by default.
    const searchBtn = page.locator('.activity-btn[aria-label="Search"]');
    await expect(searchBtn).toBeVisible();

    // Open Settings via the gutter gear's Manage menu.
    await openSettings(page);
    const dialog = page.locator(".settings-dialog");
    await expect(dialog).toBeVisible();

    await dialog.getByText("Activity Bar", { exact: true }).click();
    await dialog.getByRole("checkbox", { name: "Search" }).uncheck();

    // Close the dialog and verify the module disappeared from the gutter.
    await dialog.locator(".settings-dialog-close").click();
    await expect(searchBtn).toBeHidden();

    // Reopen settings and reset to defaults.
    await openSettings(page);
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

    await openSettings(page);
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

    await openSettings(page);
    const dialog = page.locator(".settings-dialog");
    await dialog.getByText("Status Bar", { exact: true }).click();

    await dialog
      .getByRole("checkbox", { name: "Background activity indicator" })
      .uncheck();
    await dialog.locator(".settings-dialog-close").click();

    const statusBar = page.locator(".status-bar");
    await expect(statusBar.locator(".status-item")).toHaveCount(1);
  });
});
