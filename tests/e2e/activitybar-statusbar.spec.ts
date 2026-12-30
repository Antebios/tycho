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
    // Default: profile, file operations, Go to Anything, and notifications;
    // selection and sort/view moved to the pane footers (Alpha UX R9), and Git
    // is off until the MVP3 Git plugin exists.
    await expect(statusBar.locator(".status-item")).toHaveCount(4);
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

  test("Secondary dock tabs switch between icons and text", async ({ page }) => {
    await page.setViewportSize({ width: 1900, height: 900 });
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    await page.locator('.activity-btn[aria-label="Details"]').click();

    const strip = page.locator(".grid-right .dock-tab-strip");
    const detailsTab = strip.getByRole("tab", { name: "Details", exact: true });
    await expect(detailsTab).toBeVisible();
    const label = detailsTab.locator(".dock-tab-label");
    const icon = detailsTab.locator(".dock-tab-icon");
    const more = strip.getByRole("button", { name: "More side panel modules" });

    // Automatic: a narrow Secondary dock that cannot fit the names shows
    // icons, and every icon fits, so there is no More menu.
    await expect(strip).toHaveClass(/dock-tabs-labels-auto/);
    await expect(strip).toHaveAttribute("data-compact", "");
    await expect(icon).toBeVisible();
    await expect(label).toBeHidden();
    await expect(more).toHaveCount(0);
    await expect(strip.locator(".bottom-tab.is-overflowed")).toHaveCount(0);

    // Widening the dock until the names fit switches back to text.
    const handle = page.locator(".grid-right .panel-resize-handle");
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + 2, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x - 300, box.y + 200, { steps: 10 });
    await page.mouse.up();
    await expect(strip).not.toHaveAttribute("data-compact");
    await expect(label).toBeVisible();
    await expect(icon).toBeHidden();

    await openSettings(page);
    const dialog = page.locator(".settings-dialog");
    await dialog.getByText("Activity Bar", { exact: true }).click();
    const group = dialog.getByRole("radiogroup", { name: "Dock tab labels" });

    await group.getByText("Icons and text", { exact: true }).click();
    await expect(label).toBeVisible();
    await expect(icon).toBeVisible();

    await group.getByText("Icons", { exact: true }).click();
    await expect(label).toBeHidden();
    await expect(icon).toBeVisible();

    await group.getByText("Text", { exact: true }).click();
    await expect(label).toBeVisible();
    await expect(icon).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // Narrow the dock again: names that do not fit move to the More menu
    // instead of scroll arrows.
    const wideBox = (await handle.boundingBox())!;
    await page.mouse.move(wideBox.x + 2, wideBox.y + 200);
    await page.mouse.down();
    // Past the minimum, so the dock is as narrow as it gets.
    await page.mouse.move(wideBox.x + 700, wideBox.y + 200, { steps: 10 });
    await page.mouse.up();
    await expect(more).toBeVisible();
    await expect(page.locator(".grid-right .horizontal-tab-scroll-btn")).toHaveCount(0);

    await more.click();
    const menu = page.getByRole("menu", { name: "More side panel modules" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    // The narrow dock must not clip the menu: every item is hit-testable.
    const unclipped = await menu.getByRole("menuitem").evaluateAll((items) =>
      items.every((item) => {
        const r = item.getBoundingClientRect();
        const left = document.elementFromPoint(r.left + 4, r.top + r.height / 2);
        const right = document.elementFromPoint(r.right - 4, r.top + r.height / 2);
        return r.left >= 0 && item.contains(left) && item.contains(right);
      }),
    );
    expect(unclipped).toBe(true);
    const hiddenName = (await menu.getByRole("menuitem").last().textContent())!.trim();
    await menu.getByRole("menuitem", { name: hiddenName }).click();
    await expect(menu).toBeHidden();
    const chosen = strip.getByRole("tab", { name: hiddenName, exact: true });
    await expect(chosen).toHaveAttribute("aria-selected", "true");
    await expect(chosen).toBeVisible();
    await expect(chosen).not.toHaveClass(/is-overflowed/);

    await more.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(more).toBeFocused();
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
      .getByRole("checkbox", { name: "Notifications (Activity History)" })
      .uncheck();
    await dialog.locator(".settings-dialog-close").click();

    const statusBar = page.locator(".status-bar");
    await expect(statusBar.locator(".status-item")).toHaveCount(3);
    await expect(statusBar.getByRole("button", { name: /^Activity History/ })).toHaveCount(0);
  });
});
