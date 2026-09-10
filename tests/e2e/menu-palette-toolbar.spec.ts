import { test, expect } from "@playwright/test";

test.describe("MVP2 Phase 2: menu bar, command palette, main toolbar", () => {
  test("View menu groups commands and toggling a density command closes it", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.getByRole("button", { name: "View", exact: true }).click();
    const menu = page.locator('.dropdown-menu[aria-label="View menu"]');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Layout" })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Sort" })).toBeVisible();
    await menu.getByRole("menuitem", { name: "Appearance" }).click();
    await expect(
      menu.getByRole("menuitem", { name: "Compact" }),
    ).toBeVisible();

    await menu.getByRole("menuitem", { name: "Compact" }).click();
    await expect(menu).toBeHidden();
  });

  test("View menu keyboard navigation opens and closes a submenu", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "View", exact: true }).click();

    const menu = page.locator('.dropdown-menu[aria-label="View menu"]');
    await page.keyboard.press("ArrowRight");
    await expect(menu.getByRole("menu", { name: "Layout View menu" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(menu.getByRole("menu", { name: "Layout View menu" })).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  test("File menu New Folder command opens the create dialog", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.getByRole("button", { name: "File", exact: true }).click();
    const menu = page.locator('.dropdown-menu[aria-label="File menu"]');
    await expect(menu).toBeVisible();
    await menu.getByRole("menuitem", { name: "New Folder" }).click();

    await expect(page.locator(".file-list-operation-dialog")).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press("Escape");
  });

  test("command palette opens via Ctrl+Shift+P and filters commands", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.keyboard.press("Control+Shift+P");
    const palette = page.locator(".command-palette");
    await expect(palette).toBeVisible();

    await palette.locator(".command-palette-input").fill("select all");
    await expect(
      palette.getByRole("option", { name: /Select All/ }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();
  });

  test("main toolbar renders with default buttons", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".main-toolbar")).toBeVisible();
    await expect(page.locator(".main-toolbar-btn")).toHaveCount(9);
  });

  test("main toolbar context menu hides the toolbar", async ({ page }) => {
    await page.goto("/");
    const toolbar = page.locator(".main-toolbar");
    await toolbar.click({ button: "right" });

    const menu = page.getByRole("menu", { name: "Main toolbar options" });
    await expect(menu).toBeVisible();
    await menu.getByRole("menuitem", { name: "Hide Main Toolbar" }).click();
    await expect(toolbar).toBeHidden();

    await page.getByRole("button", { name: "View", exact: true }).click();
    const viewMenu = page.locator('.dropdown-menu[aria-label="View menu"]');
    await viewMenu.getByRole("menuitem", { name: "Layout" }).click();
    await viewMenu
      .getByRole("menuitem", { name: "Toggle Main Toolbar" })
      .click();
    await expect(toolbar).toBeVisible();
  });

  test("Help menu opens the keyboard shortcut reference", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Help", exact: true }).click();
    await page.getByRole("menuitem", { name: "Keyboard Shortcuts" }).click();

    const dialog = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
    await expect(dialog).toBeVisible();
    const newFolderShortcutRow = dialog
      .locator(".keyboard-shortcuts-row")
      .filter({ hasText: "New Folder" });
    await expect(newFolderShortcutRow).toContainText("Ctrl+Shift+N");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("Help menu opens build information in the About dialog", async ({
    page,
  }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Help", exact: true }).click();
    await page.getByRole("menuitem", { name: "About", exact: true }).click();

    const dialog = page.getByRole("dialog", { name: "About Tycho" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".about-dialog-logo")).toHaveAttribute(
      "src",
      /^data:image\/svg\+xml,.*Tycho%20application%20icon/,
    );
    await expect(dialog.getByText("Tycho", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Version", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Commit", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Built", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Target", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Profile", { exact: true })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("main toolbar configuration persists for the active profile", async ({
    page,
  }) => {
    await page.goto("/");

    await page
      .getByRole("navigation", { name: "Activity" })
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    await page.getByRole("button", { name: "More settings…", exact: true }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(settings).toBeVisible();
    await settings.getByRole("button", { name: "Main Toolbar" }).click();
    await settings.getByLabel("Main toolbar button display").click();
    await page.getByRole("option", { name: "Icons and labels" }).click();
    await settings
      .getByRole("checkbox", { name: "Delete", exact: true })
      .setChecked(false);
    await settings.getByLabel("Close settings").click();

    await expect(page.locator(".main-toolbar-btn-with-label")).toHaveCount(8);
    await expect(
      page.getByRole("button", { name: "Delete", exact: true }),
    ).toHaveCount(0);

    await page.reload();
    await expect(page.locator(".main-toolbar-btn-with-label")).toHaveCount(8);
    await expect(
      page.getByRole("button", { name: "Delete", exact: true }),
    ).toHaveCount(0);
  });
});
