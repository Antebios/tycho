import { expect, test, type Page } from "@playwright/test";

/** Alpha UX R6 keyboard basics and R4 menu availability / Go menu. */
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

    const listings: Record<string, Array<[string, boolean]>> = {
      "/": [["work", true]],
      "/work": [["other", true], ["project", true]],
      "/work/project": [
        ["src", true],
        ["a.txt", false],
        ["b.txt", false],
        ["c.txt", false],
        ["d.txt", false],
      ],
      "/work/project/src": [["main.ts", false]],
    };

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return { name: "root", path: rootPath, isDirectory: true, children: [] };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        const entries = (listings[path] ?? []).map(([name, isDirectory]) => ({
          name,
          path: `${path === "/" ? "" : path}/${name}`,
          isDirectory,
          size: isDirectory ? 0 : 10,
          modified: 1700000000,
          created: 1690000000,
          accessed: 1710000000,
          readonly: false,
        }));
        return { path, entries };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

const pane = (page: Page, id: "primary" | "secondary") =>
  page.locator(`[data-pane="${id}"]`);
const row = (page: Page, id: "primary" | "secondary", name: string) =>
  pane(page, id).locator("tbody [data-file-entry]").filter({ hasText: name });
const currentFolder = (page: Page, id: "primary" | "secondary") =>
  pane(page, id).locator(".file-list-breadcrumb-segment.is-current");
const selectedRows = (page: Page, id: "primary" | "secondary") =>
  pane(page, id).locator("tbody [data-file-entry].selected");

/** View menu → File View → Tree View, applied to the focused pane. */
async function switchToTreeView(page: Page) {
  await page.getByRole("button", { name: "View", exact: true }).click();
  const menu = page.locator('.dropdown-menu[aria-label="View menu"]');
  await menu.getByRole("menuitem", { name: "File View" }).click();
  await menu.getByRole("menuitem", { name: "Tree View" }).click();
  await expect(page.locator(".content-tree-row").first()).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(row(page, "primary", "a.txt")).toBeVisible();
});

test.describe("keyboard basics", () => {
  test("Enter opens folders; Backspace, Alt+Up, and Alt+Left/Right navigate", async ({
    page,
  }) => {
    await row(page, "primary", "src").click();
    await page.keyboard.press("Enter");
    await expect(currentFolder(page, "primary")).toHaveText("src");

    await page.keyboard.press("Backspace");
    await expect(currentFolder(page, "primary")).toHaveText("project");
    await expect(row(page, "primary", "src")).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("Alt+ArrowLeft");
    await expect(currentFolder(page, "primary")).toHaveText("src");
    await page.keyboard.press("Alt+ArrowRight");
    await expect(currentFolder(page, "primary")).toHaveText("project");

    await page.keyboard.press("Alt+ArrowUp");
    await expect(currentFolder(page, "primary")).toHaveText("work");
    await expect(row(page, "primary", "project")).toHaveAttribute("aria-selected", "true");
  });

  test("Shift extends, Ctrl moves the cursor only, and Ctrl+Space toggles", async ({
    page,
  }) => {
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(selectedRows(page, "primary")).toHaveCount(3);

    await page.keyboard.press("Control+ArrowDown");
    await expect(selectedRows(page, "primary")).toHaveCount(3);
    await expect(row(page, "primary", "d.txt")).toHaveAttribute("data-cursor", "true");
    await expect(row(page, "primary", "d.txt")).toHaveCSS("outline-style", "solid");

    await page.keyboard.press("Control+Space");
    await expect(selectedRows(page, "primary")).toHaveCount(4);
    await page.keyboard.press("Control+Space");
    await expect(selectedRows(page, "primary")).toHaveCount(3);

    await page.keyboard.press("Home");
    await expect(selectedRows(page, "primary")).toHaveCount(1);
    await expect(row(page, "primary", "src")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Shift+PageDown");
    await expect(selectedRows(page, "primary")).toHaveCount(5);
  });

  test("the secondary pane has range keys and its own parent navigation", async ({
    page,
  }) => {
    await page.getByTitle("Split vertically").click();
    await expect(row(page, "secondary", "a.txt")).toBeVisible();

    await row(page, "secondary", "a.txt").click();
    await page.keyboard.press("Shift+End");
    await expect(selectedRows(page, "secondary")).toHaveCount(4);
    await expect(selectedRows(page, "primary")).toHaveCount(0);

    await page.keyboard.press("Backspace");
    await expect(currentFolder(page, "secondary")).toHaveText("work");
    await expect(currentFolder(page, "primary")).toHaveText("project");
  });

  test("path row icon buttons include Up", async ({ page }) => {
    const primary = pane(page, "primary");
    await expect(primary.getByRole("button", { name: "Back" })).toBeDisabled();
    await primary.getByRole("button", { name: "Up" }).click();
    await expect(currentFolder(page, "primary")).toHaveText("work");
    await primary.getByRole("button", { name: "Back" }).click();
    await expect(currentFolder(page, "primary")).toHaveText("project");
  });

  test("Tree view: Ctrl+Arrow moves only the cursor, including into nested rows", async ({
    page,
  }) => {
    await switchToTreeView(page);
    await row(page, "primary", "a.txt").click();

    await page.keyboard.press("Control+ArrowDown");
    await expect(row(page, "primary", "b.txt")).toHaveAttribute("data-cursor", "true");
    await expect(row(page, "primary", "a.txt")).not.toHaveAttribute("data-cursor", "true");
    await expect(selectedRows(page, "primary")).toHaveCount(1);
    await expect(row(page, "primary", "a.txt")).toHaveClass(/selected/);

    await page.keyboard.press("Control+Space");
    await expect(selectedRows(page, "primary")).toHaveCount(2);

    await page.keyboard.press("ArrowDown");
    await expect(selectedRows(page, "primary")).toHaveCount(1);
    await expect(row(page, "primary", "c.txt")).toHaveClass(/selected/);
    await expect(row(page, "primary", "c.txt")).toHaveAttribute("data-cursor", "true");

    await row(page, "primary", "src").click();
    await page.keyboard.press("ArrowRight");
    await expect(row(page, "primary", "main.ts")).toBeVisible();
    await page.keyboard.press("Control+ArrowDown");
    await expect(row(page, "primary", "main.ts")).toHaveAttribute("data-cursor", "true");
    await expect(row(page, "primary", "src")).toHaveClass(/selected/);
    await expect(row(page, "primary", "main.ts")).not.toHaveClass(/selected/);

    await page.keyboard.press("Control+Space");
    await expect(row(page, "primary", "main.ts")).toHaveClass(/selected/);
    await expect(row(page, "primary", "src")).not.toHaveClass(/selected/);
  });

  test("Tree view Ctrl+Arrow works in the secondary pane", async ({ page }) => {
    await page.getByTitle("Split vertically").click();
    await row(page, "secondary", "a.txt").click();
    await switchToTreeView(page);
    await row(page, "secondary", "a.txt").click();

    await page.keyboard.press("Control+ArrowDown");
    await expect(row(page, "secondary", "b.txt")).toHaveAttribute("data-cursor", "true");
    await expect(selectedRows(page, "secondary")).toHaveCount(1);
    await expect(row(page, "secondary", "a.txt")).toHaveClass(/selected/);
    await expect(selectedRows(page, "primary")).toHaveCount(0);
  });

  test("Ctrl+Tab cycles the focused pane's tabs", async ({ page }) => {
    await page.getByTitle("Split vertically").click();
    const secondaryTabs = pane(page, "secondary").locator(".file-list-tab");
    await row(page, "secondary", "a.txt").click();
    await page.keyboard.press("Control+T");
    await expect(secondaryTabs).toHaveCount(2);
    await expect(secondaryTabs.nth(1)).toHaveClass(/is-active/);

    await page.keyboard.press("Control+Tab");
    await expect(secondaryTabs.nth(0)).toHaveClass(/is-active/);
    await expect(pane(page, "primary").locator(".file-list-tab")).toHaveCount(1);
  });
});

test.describe("menus", () => {
  const runSelectionCommand = async (page: Page, name: string) => {
    await page.getByRole("button", { name: "Selection", exact: true }).click();
    await page
      .locator('.dropdown-menu[aria-label="Selection menu"]')
      .getByRole("menuitem", { name })
      .click();
  };

  test("Selection menu inverts and selects the same extension", async ({ page }) => {
    await row(page, "primary", "a.txt").click();
    await runSelectionCommand(page, "Invert Selection");
    await expect(selectedRows(page, "primary")).toHaveCount(4);
    await expect(row(page, "primary", "a.txt")).not.toHaveClass(/selected/);

    await row(page, "primary", "a.txt").click();
    await runSelectionCommand(page, "Select Same Extension");
    await expect(selectedRows(page, "primary")).toHaveCount(4);
    await expect(row(page, "primary", "src")).not.toHaveClass(/selected/);
  });

  test("Select by Pattern selects matching names and reports no match", async ({
    page,
  }) => {
    await runSelectionCommand(page, "Select by Pattern...");
    const dialog = page.getByRole("dialog", { name: "Select by Pattern" });
    const input = dialog.getByLabel("Pattern");
    await expect(input).toBeFocused();
    await input.fill("b*; C*");
    await input.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(selectedRows(page, "primary")).toHaveCount(2);

    await runSelectionCommand(page, "Select by Pattern...");
    await input.fill("*.zip");
    await input.press("Enter");
    await expect(dialog.getByRole("alert")).toHaveText("No items match this pattern.");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(selectedRows(page, "primary")).toHaveCount(2);
  });

  test("selection tools act on the focused secondary pane", async ({ page }) => {
    await page.getByTitle("Split vertically").click();
    await row(page, "secondary", "a.txt").click();
    await runSelectionCommand(page, "Invert Selection");
    await expect(selectedRows(page, "secondary")).toHaveCount(4);
    await expect(selectedRows(page, "primary")).toHaveCount(0);
  });
  test("unavailable items stay visible, greyed, and are skipped", async ({ page }) => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const menu = page.locator('.dropdown-menu[aria-label="Edit menu"]');
    const rename = menu.getByRole("menuitem", { name: /^Rename/ });
    await expect(rename).toBeVisible();
    await expect(rename).toHaveAttribute("aria-disabled", "true");
    await rename.click({ force: true });
    await expect(menu).toBeVisible();
    await expect(page.locator(".file-list-operation-dialog")).toHaveCount(0);

    // Undo and Redo are unavailable too, so the first highlight skips them.
    await expect(menu.locator(".dropdown-menu-item.is-highlighted")).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("Go menu navigates the focused pane and offers Recent and Favorites", async ({
    page,
  }) => {
    const openGo = async () => {
      await page.getByRole("button", { name: "Go", exact: true }).click();
      return page.locator('.dropdown-menu[aria-label="Go menu"]');
    };

    let menu = await openGo();
    await expect(menu.getByRole("menuitem", { name: /^Back/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(menu.getByRole("menuitem", { name: /Alt\+Up/ })).toBeVisible();
    await menu.getByRole("menuitem", { name: /^Up/ }).click();
    await expect(currentFolder(page, "primary")).toHaveText("work");

    menu = await openGo();
    await menu.getByRole("menuitem", { name: /^Back/ }).click();
    await expect(currentFolder(page, "primary")).toHaveText("project");

    menu = await openGo();
    await menu.getByRole("menuitem", { name: /^Go to Path/ }).click();
    await expect(pane(page, "primary").getByLabel("Edit current path")).toBeFocused();
    await page.keyboard.press("Escape");

    menu = await openGo();
    await menu.getByRole("menuitem", { name: "Recent" }).click();
    const recent = menu.getByRole("menu", { name: "Recent Go menu" });
    await expect(recent.getByRole("menuitem", { name: "work" })).toBeVisible();
    await recent.getByRole("menuitem", { name: "work" }).click();
    await expect(currentFolder(page, "primary")).toHaveText("work");
  });

  test("Go menu acts on the secondary pane when it has focus", async ({ page }) => {
    await page.getByTitle("Split vertically").click();
    await row(page, "secondary", "a.txt").click();
    await page.getByRole("button", { name: "Go", exact: true }).click();
    await page
      .locator('.dropdown-menu[aria-label="Go menu"]')
      .getByRole("menuitem", { name: /^Up/ })
      .click();
    await expect(currentFolder(page, "secondary")).toHaveText("work");
    await expect(currentFolder(page, "primary")).toHaveText("project");
  });

  test("Go menu ends with Focus Other Pane, available only in a split", async ({ page }) => {
    const openGo = async () => {
      await page.getByRole("button", { name: "Go", exact: true }).click();
      return page.locator('.dropdown-menu[aria-label="Go menu"]');
    };

    let menu = await openGo();
    const last = menu.locator(":scope > .dropdown-menu-item").last();
    await expect(last).toContainText("Focus Other Pane");
    await expect(last).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");

    await page.getByTitle("Split vertically").click();
    await row(page, "primary", "a.txt").click();
    menu = await openGo();
    await menu.getByRole("menuitem", { name: /^Focus Other Pane/ }).click();
    await expect(pane(page, "secondary")).toHaveAttribute("data-pane-active", "true");
  });
});

test.describe("title bar", () => {
  test("the Command Center shows the focused pane's folder and opens Go to Anything", async ({
    page,
  }) => {
    const center = page.getByRole("button", { name: "Go to Anything" });
    await expect(center.locator("strong")).toHaveText("project");
    await expect(center).toContainText("/work");
    await expect(center).toHaveAttribute("title", /\/work\/project/);

    await page.getByTitle("Split vertically").click();
    await row(page, "secondary", "src").click();
    await page.keyboard.press("Enter");
    await expect(currentFolder(page, "secondary")).toHaveText("src");
    await expect(center.locator("strong")).toHaveText("src");

    await row(page, "primary", "a.txt").click();
    await expect(center.locator("strong")).toHaveText("project");

    await center.click();
    await expect(page.getByRole("combobox", { name: "Go to Anything" })).toBeFocused();
  });
});

/** Counts `list_directory` calls, so a refresh is observable. */
async function countListings(page: Page) {
  await page.evaluate(() => {
    const internals = (window as any).__TAURI_INTERNALS__;
    const original = internals.invoke;
    (window as any).__listings = 0;
    internals.invoke = (cmd: string, args?: any) => {
      if (cmd === "list_directory") (window as any).__listings += 1;
      return original(cmd, args);
    };
  });
  return () => page.evaluate(() => (window as any).__listings as number);
}

test.describe("keybinding service (R15)", () => {
  test("Ctrl+B, Ctrl+J, and F5 do what the menus show", async ({ page }) => {
    const primaryToggle = page.getByRole("button", { name: "Toggle Primary Side Bar" });
    const panelToggle = page.getByRole("button", { name: "Toggle Panel" });
    await expect(primaryToggle).toHaveAttribute("aria-pressed", "true");
    await expect(primaryToggle).toHaveAttribute("title", "Toggle Primary Side Bar (Ctrl+B)");

    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+b");
    await expect(primaryToggle).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Control+b");
    await expect(primaryToggle).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Control+j");
    await expect(panelToggle).toHaveAttribute("aria-pressed", "true");
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+j");
    await expect(panelToggle).toHaveAttribute("aria-pressed", "false");

    const listings = await countListings(page);
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("F5");
    await expect.poll(listings).toBeGreaterThan(0);
  });

  test("text fields keep their own keys", async ({ page }) => {
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+l");
    const field = pane(page, "primary").locator(".file-list-breadcrumb-input");
    await expect(field).toBeFocused();
    await page.keyboard.press("Control+n");
    await expect(page.locator(".file-list-operation-dialog")).toHaveCount(0);
    await expect(field).toBeFocused();

    await page.keyboard.press("Escape");
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+n");
    await expect(page.locator(".file-list-operation-dialog")).toBeVisible();
  });

  test("type-ahead follows keyboard focus without the pointer", async ({ page }) => {
    await page.keyboard.press("Control+1");
    await page.keyboard.type("c");
    await expect(selectedRows(page, "primary")).toHaveCount(1);
    await expect(selectedRows(page, "primary")).toContainText("c.txt");
  });

  test("F6 and Ctrl+2 reach the second pane", async ({ page }) => {
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+2");
    await expect(pane(page, "secondary")).toHaveAttribute("data-pane-active", "true");
    await page.keyboard.press("F6");
    await expect(pane(page, "primary")).toHaveAttribute("data-pane-active", "true");
  });
});

test.describe("Commander keymap (R15)", () => {
  test.beforeEach(async ({ page }) => {
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+,");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("button", { name: "Keyboard", exact: true }).click();
    await settings.getByRole("radiogroup", { name: "Keymap" }).getByText("Commander").click();
    await page.keyboard.press("Escape");
    await expect(settings).toHaveCount(0);
  });

  test("arrows move the cursor, Insert marks, and F-keys act on marks", async ({ page }) => {
    await expect(page.getByRole("toolbar", { name: "Function keys" })).toBeVisible();
    await expect(page.locator(".status-bar")).toContainText("Commander keymap");

    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Escape");
    await expect(selectedRows(page, "primary")).toHaveCount(0);

    await page.keyboard.press("ArrowDown");
    await expect(selectedRows(page, "primary")).toHaveCount(0);
    await page.keyboard.press("Insert");
    await page.keyboard.press("Insert");
    await expect(selectedRows(page, "primary")).toHaveText([/b\.txt/, /c\.txt/]);
    await expect(pane(page, "primary").locator(".file-list-footer")).toContainText("2 marked");

    await page.keyboard.press("F5");
    const dialog = page.getByRole("dialog", { name: "Copy To" });
    await expect(dialog.getByRole("region", { name: "Copy 2 items" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("with nothing marked, commands use the cursor item", async ({ page }) => {
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Escape");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("F5");
    const sources = page
      .getByRole("dialog", { name: "Copy To" })
      .getByRole("region", { name: "Copy 1 item" });
    await expect(sources).toContainText("c.txt");
  });

  test("Tab switches panes and the function-key bar runs commands", async ({ page }) => {
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+2");
    await expect(pane(page, "secondary")).toHaveAttribute("data-pane-active", "true");
    await page.keyboard.press("Tab");
    await expect(pane(page, "primary")).toHaveAttribute("data-pane-active", "true");

    await page.getByRole("button", { name: "F7: New Folder" }).click();
    await expect(page.locator(".file-list-operation-dialog")).toBeVisible();
  });
});

test.describe("Keyboard Shortcuts dialog (R15)", () => {
  async function openShortcuts(page: Page) {
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+,");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("button", { name: "Keyboard", exact: true }).click();
    await settings.getByRole("button", { name: "Edit Keyboard Shortcuts…" }).click();
    const dialog = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  test("records, uses, and resets a shortcut", async ({ page }) => {
    const dialog = await openShortcuts(page);
    await dialog.getByRole("searchbox", { name: "Search keyboard shortcuts" }).fill("primary side");
    const item = dialog.getByRole("listitem", { name: "Toggle Primary Side Bar" });
    await item.getByRole("button", { name: "Change Ctrl+B for Toggle Primary Side Bar" }).click();
    await expect(item.getByText("Press the new shortcut.")).toBeVisible();

    await page.keyboard.press("F2");
    await expect(item).toContainText("Also bound to Rename");
    await item.getByRole("button", { name: "Record Again" }).click();
    await page.keyboard.press("Control+Shift+E");
    await item.getByRole("button", { name: "Save" }).click();
    await expect(item.getByRole("button", { name: /^Change Ctrl\+Shift\+E/ })).toBeVisible();
    await expect(item.getByRole("button", { name: /^Change Ctrl\+B/ })).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await page.keyboard.press("Escape");
    const primaryToggle = page.getByRole("button", { name: "Toggle Primary Side Bar" });
    await expect(primaryToggle).toHaveAttribute("title", "Toggle Primary Side Bar (Ctrl+Shift+E)");
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+b");
    await expect(primaryToggle).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Control+Shift+E");
    await expect(primaryToggle).toHaveAttribute("aria-pressed", "false");

    const again = await openShortcuts(page);
    await again.getByRole("button", { name: "Reset Toggle Primary Side Bar" }).click();
    await expect(
      again.getByRole("button", { name: "Change Ctrl+B for Toggle Primary Side Bar" }),
    ).toBeVisible();
  });
});
