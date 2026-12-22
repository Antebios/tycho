import { expect, test, type Page } from "@playwright/test";
import { openSettings } from "./helpers/settings";

/** Alpha UX Review R5 + R21: path row without text buttons, and the Manage menu. */
async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tycho:workspace-state",
      JSON.stringify({
        version: 1,
        openPaths: ["/work/project"],
        activePath: "/work/project",
        selectedPath: "/work/project",
      }),
    );

    (window as any).__copiedText = null;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          (window as any).__copiedText = text;
        },
      },
      configurable: true,
    });

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return { name: "root", path: rootPath, isDirectory: true, children: [] };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        return {
          path,
          entries: [
            {
              name: "notes.txt",
              path: `${path === "/" ? "" : path}/notes.txt`,
              isDirectory: false,
              size: 10,
              modified: 1700000000,
              created: 1690000000,
              accessed: 1710000000,
              readonly: false,
            },
          ],
        };
      }
      // A test can set `__personalLuaStatus` to simulate a pending approval.
      const luaStatus = (window as any).__personalLuaStatus;
      if (luaStatus && (cmd === "get_personal_lua_status" || cmd === "refresh_personal_lua_health")) {
        return luaStatus;
      }
      if (luaStatus && cmd === "list_personal_lua_commands") return [];
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

const copiedText = (page: Page) =>
  page.evaluate(() => (window as any).__copiedText as string | null);

const workCrumb = (page: Page) =>
  page
    .locator('[data-pane="primary"]')
    .getByLabel("Navigate to /work", { exact: true });

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(
    page.locator('[data-pane="primary"] tbody [data-file-entry]'),
  ).toHaveCount(1);
});

test.describe("path row", () => {
  test("has no text Copy Path or Edit Path buttons and no setting for them", async ({
    page,
  }) => {
    const primary = page.locator('[data-pane="primary"]');
    await expect(primary.getByTitle("Edit full path")).toHaveCount(0);
    await expect(primary.getByTitle("Copy full path")).toHaveCount(0);

    await openSettings(page);
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await expect(dialog.getByRole("heading", { name: "Pane display" })).toBeVisible();
    await expect(dialog.getByText(/copy\/edit path/i)).toHaveCount(0);
  });

  test("Ctrl+L edits the path with the whole path selected in each pane", async ({
    page,
  }) => {
    const primary = page.locator('[data-pane="primary"]');
    await primary.locator(".file-list-tab").first().click();
    await page.keyboard.press("Control+L");
    const primaryInput = primary.getByLabel("Edit current path");
    await expect(primaryInput).toBeFocused();
    await expect(primaryInput).toHaveValue("/work/project");
    expect(
      await primaryInput.evaluate(
        (el: HTMLInputElement) => el.selectionEnd! - el.selectionStart!,
      ),
    ).toBe("/work/project".length);
    await page.keyboard.press("Escape");
    await expect(primaryInput).toHaveCount(0);

    await page.getByTitle("Split vertically").click();
    const secondary = page.locator('[data-pane="secondary"]');
    await secondary.locator(".file-list-tab").first().click();
    await page.keyboard.press("Control+L");
    const secondaryInput = secondary.getByLabel("Edit current path");
    await expect(secondaryInput).toBeFocused();
    await expect(secondaryInput).not.toHaveValue("");
    await expect(primary.getByLabel("Edit current path")).toHaveCount(0);
  });

  test("Ctrl+L outside the file lister edits the focused pane's path", async ({
    page,
  }) => {
    const primary = page.locator('[data-pane="primary"]');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Control+L");
    await expect(primary.getByLabel("Edit current path")).toBeFocused();
    await page.keyboard.press("Escape");

    await page.getByTitle("Split vertically").click();
    const secondary = page.locator('[data-pane="secondary"]');
    await secondary.locator(".file-list-tab").first().click();
    await page
      .getByRole("navigation", { name: "Activity" })
      .getByRole("button", { name: "Help", exact: true })
      .focus();
    await page.keyboard.press("Control+L");
    await expect(secondary.getByLabel("Edit current path")).toBeFocused();
    await expect(primary.getByLabel("Edit current path")).toHaveCount(0);
  });

  test("path-row nav buttons show a pressed state", async ({ page }) => {
    const up = page.locator('[data-pane="primary"] .pane-nav-btn[aria-label="Refresh"]');
    const box = await up.boundingBox();
    expect(box).not.toBeNull();
    const resting = await up.evaluate((el) => getComputedStyle(el).transform);
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await expect
      .poll(() => up.evaluate((el) => getComputedStyle(el).transform))
      .not.toBe(resting);
    await page.mouse.up();
    await expect
      .poll(() => up.evaluate((el) => getComputedStyle(el).transform))
      .toBe(resting);
  });

  test("clicking empty list space focuses that pane for Ctrl+L", async ({
    page,
  }) => {
    const primary = page.locator('[data-pane="primary"]');
    const emptySpace = async (pane: typeof primary) => {
      const box = await pane.locator(".file-list-table-wrap").boundingBox();
      expect(box).not.toBeNull();
      // Mid-height: below the single row, clear of bottom-right toasts.
      await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    };

    await emptySpace(primary);
    await page.keyboard.press("Control+L");
    await expect(primary.getByLabel("Edit current path")).toBeFocused();
    await page.keyboard.press("Escape");

    await page.getByTitle("Split vertically").click();
    const secondary = page.locator('[data-pane="secondary"]');
    await primary.locator("tbody [data-file-entry]").first().click();
    await emptySpace(secondary);
    await page.keyboard.press("Control+L");
    await expect(secondary.getByLabel("Edit current path")).toBeFocused();
    await expect(primary.getByLabel("Edit current path")).toHaveCount(0);
    await page.keyboard.press("Escape");

    await emptySpace(primary);
    await page.keyboard.press("Control+L");
    await expect(primary.getByLabel("Edit current path")).toBeFocused();
    await expect(secondary.getByLabel("Edit current path")).toHaveCount(0);
  });

  test("context menu copies a crumb's path and name and edits it", async ({
    page,
  }) => {
    const primary = page.locator('[data-pane="primary"]');
    const menu = page.locator(".path-row-context-menu");
    const toasts = page.getByLabel("Notifications");

    await workCrumb(page).click({ button: "right" });
    await menu.getByRole("menuitem", { name: "Copy Path" }).click();
    await expect.poll(() => copiedText(page)).toBe("/work");
    await expect(toasts).toContainText("Copied /work");
    await expect(menu).toHaveCount(0);

    await primary
      .locator(".file-list-breadcrumb-trail")
      .click({ button: "right", position: { x: 4, y: 4 } });
    await menu.getByRole("menuitem", { name: "Copy as Name" }).click();
    await expect.poll(() => copiedText(page)).toBe("project");

    await workCrumb(page).click({ button: "right" });
    await menu.getByRole("menuitem", { name: /Edit Path/ }).click();
    await expect(primary.getByLabel("Edit current path")).toHaveValue("/work");
  });

  test("context menu adds and removes a breadcrumb folder from Quick Access", async ({
    page,
  }) => {
    const menu = page.locator(".path-row-context-menu");
    const addAction = menu.getByRole("menuitem", {
      name: /Add to (Quick Access|Favorites)/,
    });

    await workCrumb(page).click({ button: "right" });
    await addAction.click();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const state = JSON.parse(
            localStorage.getItem("tycho:workspace-state") ?? "{}",
          );
          return state.favorites?.map(
            (favorite: { path: string }) => favorite.path,
          );
        }),
      )
      .toContain("/work");

    await workCrumb(page).click({ button: "right" });
    await menu
      .getByRole("menuitem", { name: /Remove from (Quick Access|Favorites)/ })
      .click();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const state = JSON.parse(
            localStorage.getItem("tycho:workspace-state") ?? "{}",
          );
          return state.favorites?.map(
            (favorite: { path: string }) => favorite.path,
          );
        }),
      )
      .not.toContain("/work");

    await page.getByTitle("Split vertically").click();
    const secondary = page.locator('[data-pane="secondary"]');
    await secondary.getByLabel("Navigate to /work", { exact: true }).click({
      button: "right",
    });
    await secondary
      .locator(".path-row-context-menu")
      .getByRole("menuitem", { name: /Add to (Quick Access|Favorites)/ })
      .click();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const state = JSON.parse(
            localStorage.getItem("tycho:workspace-state") ?? "{}",
          );
          return state.favorites?.map(
            (favorite: { path: string }) => favorite.path,
          );
        }),
      )
      .toContain("/work");
  });

  test("Escape closes the path context menu", async ({ page }) => {
    await workCrumb(page).click({ button: "right" });
    await expect(page.locator(".path-row-context-menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".path-row-context-menu")).toHaveCount(0);
  });

  test("Edit > Copy Path copies the folder when nothing is selected", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page
      .locator('.dropdown-menu[aria-label="Edit menu"]')
      .getByRole("menuitem", { name: /^Copy Path/ })
      .click();
    await expect.poll(() => copiedText(page)).toBe("/work/project");
    await expect(page.getByLabel("Notifications")).toContainText(
      "Copied /work/project",
    );
  });

  test("copy icon appears on hover and copies the folder path", async ({
    page,
  }) => {
    const primary = page.locator('[data-pane="primary"]');
    const copyButton = primary.locator(".file-list-breadcrumb-copy");
    await page.mouse.move(1, 1);
    await expect(copyButton).toHaveCSS("opacity", "0");
    await primary.locator(".file-list-breadcrumb").hover();
    await expect(copyButton).toHaveCSS("opacity", "1");
    await copyButton.click();
    await expect.poll(() => copiedText(page)).toBe("/work/project");
  });
});

test.describe("Manage menu", () => {
  test("the gear is the last Activity Bar item and opens the Manage menu", async ({
    page,
  }) => {
    const activity = page.getByRole("navigation", { name: "Activity" });
    const gear = activity.getByRole("button", { name: "Manage", exact: true });
    await expect(activity.locator("button").last()).toHaveAttribute(
      "aria-label",
      "Manage",
    );
    await expect(gear).toHaveAttribute("aria-haspopup", "menu");
    await expect(gear).toHaveAttribute("aria-expanded", "false");
    await expect(gear.locator(".activity-btn-attention")).toHaveCount(0);

    await gear.click();
    await expect(gear).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("menu", { name: "Manage" });
    await expect(menu.getByRole("menuitem")).toHaveText([
      /Command Palette…\s*Ctrl\+Shift\+P/,
      /Settings\s*Ctrl\+,/,
      "Keyboard Shortcuts",
      "Extensions",
      /^Themes/,
      "Layout…",
      "Manage Profiles…",
    ]);
    await expect(page.getByText("Pane display settings")).toHaveCount(0);

    await menu.getByRole("menuitem", { name: "Extensions" }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(settings).toBeVisible();
    await expect(
      settings
        .locator(".settings-dialog-categories")
        .getByRole("button", { name: "Extensions" }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("the gear shows a dot that the Manage menu explains", async ({ page }) => {
    await page.addInitScript(() => {
      (window as any).__personalLuaStatus = {
        enabled: true,
        loaded: false,
        commandCount: 0,
        requestedCapabilities: ["processRun"],
        approvedCapabilities: [],
        approvalRequired: true,
      };
    });
    await page.reload();
    const gear = page
      .getByRole("navigation", { name: "Activity" })
      .getByRole("button", { name: "Manage", exact: true });
    await expect(gear.locator(".activity-btn-attention")).toBeVisible();
    await expect(gear).toHaveAttribute("aria-description", /waiting for capability approval/);

    await gear.click();
    const extensions = page
      .getByRole("menu", { name: "Manage" })
      .getByRole("menuitem", { name: /^Extensions/ });
    await expect(extensions).toContainText(
      "Your personal Lua script is waiting for capability approval.",
    );
  });

  test("Themes opens a submenu with the arrow keys", async ({ page }) => {
    const gear = page.getByRole("button", { name: "Manage", exact: true });
    await gear.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu", { name: "Manage" });
    const themes = menu.getByRole("menuitem", { name: /^Themes/ });
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(themes).toBeFocused();

    await page.keyboard.press("ArrowRight");
    const submenu = menu.getByRole("menu", { name: "Themes" });
    await expect(submenu.getByRole("menuitem")).toHaveText([
      "Color Theme…",
      "File Icon Theme…",
      "Product Icon Theme…",
    ]);
    await expect(submenu.getByRole("menuitem", { name: "Color Theme…" })).toBeFocused();
    await expect(themes).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("ArrowLeft");
    await expect(submenu).toHaveCount(0);
    await expect(themes).toBeFocused();
  });

  test("Color Theme… previews with the arrow keys, reverts on Escape, and applies on Enter", async ({
    page,
  }) => {
    const root = page.locator("html");
    const originalSource = await root.getAttribute("data-theme-source");
    const openPicker = async () => {
      await page.getByRole("button", { name: "Manage", exact: true }).click();
      const menu = page.getByRole("menu", { name: "Manage" });
      await menu.getByRole("menuitem", { name: /^Themes/ }).click();
      await menu.getByRole("menu", { name: "Themes" }).getByRole("menuitem", { name: "Color Theme…" }).click();
      return page.getByRole("dialog", { name: "Select Color Theme" });
    };

    let picker = await openPicker();
    await expect(picker.getByRole("combobox", { name: "Select Color Theme" })).toBeFocused();
    await expect(picker.getByRole("option", { name: /Tycho Light/ })).toBeVisible();
    await page.keyboard.press("End");
    await expect(root).toHaveAttribute("data-theme-source", "tycho");
    const previewed = await root.getAttribute("data-theme-id");
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(root).toHaveAttribute("data-theme-source", originalSource ?? "");
    expect(previewed).not.toBeNull();

    picker = await openPicker();
    await page.keyboard.type("tycho light");
    await page.keyboard.press("Enter");
    await expect(picker).toBeHidden();
    await expect(root).toHaveAttribute("data-theme-id", "tycho-light");
    await expect(root).toHaveAttribute("data-theme-source", "tycho");
  });

  test("Layout opens from Manage and the View menu", async ({ page }) => {
    await page.getByRole("button", { name: "Manage", exact: true }).click();
    await page
      .getByRole("menu", { name: "Manage" })
      .getByRole("menuitem", { name: "Layout…" })
      .click();
    const layoutPopover = page.getByRole("dialog", { name: "Layout" });
    await expect(layoutPopover).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(layoutPopover).toBeHidden();

    await page.getByRole("button", { name: "View", exact: true }).click();
    const viewMenu = page.locator('.dropdown-menu[aria-label="View menu"]');
    await viewMenu.getByRole("menuitem", { name: "Layout" }).click();
    await viewMenu
      .getByRole("menu", { name: "Layout View menu" })
      .getByRole("menuitem", { name: "Layout…" })
      .click();
    await expect(layoutPopover).toBeVisible();
  });

  test("supports the keyboard model", async ({ page }) => {
    const gear = page
      .getByRole("navigation", { name: "Activity" })
      .getByRole("button", { name: "Manage", exact: true });
    const menu = page.getByRole("menu", { name: "Manage" });

    await gear.focus();
    await page.keyboard.press("Enter");
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem", { name: /^Settings/ })).toBeFocused();
    await page.keyboard.press("End");
    await expect(
      menu.getByRole("menuitem", { name: "Manage Profiles…" }),
    ).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(gear).toBeFocused();

    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(menu).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  });

  test("an outside click closes the menu and Ctrl+, still opens Settings", async ({
    page,
  }) => {
    const gear = page
      .getByRole("navigation", { name: "Activity" })
      .getByRole("button", { name: "Manage", exact: true });
    await gear.click();
    const menu = page.getByRole("menu", { name: "Manage" });
    await expect(menu).toBeVisible();
    await page.mouse.click(700, 400);
    await expect(menu).toHaveCount(0);

    await page.locator('[data-pane="primary"] .file-list-tab').first().click();
    await page.keyboard.press("Control+,");
    await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  });
});
