import { test, expect } from "@playwright/test";
import { openSettings } from "./helpers/settings";

test.describe("MVP2 Phase 2: menu bar, command palette, main toolbar", () => {
  test("missing current-platform executable mappings stay visible but unavailable", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("tycho:settings", JSON.stringify({
        version: 21,
        mainToolbarConfig: {
          schemaVersion: 1,
          enabled: true,
          displayMode: "iconAndLabel",
          items: [
            {
              kind: "button",
              id: "other-platform-tool",
              label: "Other platform tool",
              icon: "tools",
              enabled: true,
              action: {
                kind: "executable",
                executables: {
                  macos: "/Applications/Tool.app/Contents/MacOS/tool",
                },
                arguments: [],
                workingDirectory: null,
              },
            },
            {
              kind: "menu",
              id: "other-platform-menu",
              label: "Other platform menu",
              icon: "tools",
              enabled: true,
              children: [
                {
                  kind: "button",
                  id: "nested-other-platform-tool",
                  label: "Nested other platform tool",
                  icon: "tools",
                  enabled: true,
                  action: {
                    kind: "executable",
                    executables: {
                      macos: "/Applications/Tool.app/Contents/MacOS/nested-tool",
                    },
                    arguments: [],
                    workingDirectory: null,
                  },
                },
              ],
            },
          ],
        },
      }));
    });
    await page.goto("/");

    const toolbarButton = page.getByRole("button", {
      name: "Other platform tool",
    });
    await expect(toolbarButton).toBeDisabled();
    await expect(toolbarButton).toHaveAttribute(
      "title",
      "Other platform tool: No executable is configured for this platform.",
    );

    await page.getByRole("button", { name: "Other platform menu" }).click();
    const nestedButton = page.getByRole("menuitem", {
      name: "Nested other platform tool",
    });
    await expect(nestedButton).toHaveAttribute("aria-disabled", "true");
    await expect(nestedButton).toHaveAttribute(
      "title",
      "No executable is configured for this platform.",
    );
  });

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
    await menu.getByRole("menuitem", { name: "Workspace" }).click();
    await expect(
      menu.getByRole("menuitem", { name: "Control Layout: Balanced" }),
    ).toBeVisible();
    await menu
      .getByRole("menuitem", { name: "Control Layout: Balanced" })
      .click();
    await page.getByRole("button", { name: "Layout", exact: true }).click();
    await expect(
      page
        .getByRole("dialog", { name: "Layout" })
        .getByRole("button", { name: "File lister control layout" }),
    ).toHaveText("Balanced");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "View", exact: true }).click();
    const reopenedMenu = page.locator('.dropdown-menu[aria-label="View menu"]');
    await reopenedMenu.getByRole("menuitem", { name: "Workspace" }).click();
    await expect(
      reopenedMenu.getByRole("menuitem", { name: "Compact" }),
    ).toBeVisible();

    await reopenedMenu.getByRole("menuitem", { name: "Compact" }).click();
    await expect(reopenedMenu).toBeHidden();
  });

  test("Ctrl+Alt+B toggles the Secondary Side Bar", async ({ page }) => {
    await page.goto("/");
    const secondaryDock = page.locator(".grid-right");
    await expect(secondaryDock).toHaveClass(/is-closed/);

    await page.keyboard.press("Control+Alt+b");
    await expect(secondaryDock).not.toHaveClass(/is-closed/);
    await page.keyboard.press("Control+Alt+b");
    await expect(secondaryDock).toHaveClass(/is-closed/);
  });

  test("title-bar dock toggles show their pressed state, with Layout last", async ({
    page,
  }) => {
    await page.goto("/");
    const actions = page.locator(".header-actions");
    const primary = actions.getByRole("button", { name: "Toggle Primary Side Bar" });
    const panel = actions.getByRole("button", { name: "Toggle Panel" });
    const secondary = actions.getByRole("button", { name: "Toggle Secondary Side Bar" });

    await expect(primary).toHaveAttribute("aria-pressed", "true");
    await expect(panel).toHaveAttribute("aria-pressed", "false");
    await expect(secondary).toHaveAttribute("aria-pressed", "false");
    await expect(primary).toHaveAttribute("title", /Toggle Primary Side Bar \(.+\)/);
    await expect(actions.locator("button").last()).toHaveAccessibleName("Layout");

    await secondary.click();
    await expect(secondary).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".grid-right")).not.toHaveClass(/is-closed/);

    await primary.click();
    await expect(primary).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".grid-left")).toHaveClass(/is-closed/);

    await page.keyboard.press("Control+Alt+b");
    await expect(secondary).toHaveAttribute("aria-pressed", "false");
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
    const dialog = page.locator(".file-list-operation-dialog");
    const nameInput = dialog.locator(".file-list-operation-dialog-input");
    await nameInput.fill("Help draft folder");
    const helpButton = dialog.getByRole("button", {
      name: "Open New Folder help",
    });
    await helpButton.click();
    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(
      manual.getByRole("heading", { name: "Working with Files" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(nameInput).toHaveValue("Help draft folder");
    await expect(helpButton).toBeFocused();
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
    await expect(palette.locator(".command-palette-input")).toHaveValue(">");

    await palette.locator(".command-palette-input").fill(">select all");
    await expect(
      palette.getByRole("option", { name: /Select All/ }),
    ).toBeVisible();

    const helpButton = palette.getByRole("button", {
      name: "Open Go to Anything help",
    });
    await helpButton.focus();
    await page.keyboard.press("Enter");
    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(
      manual.getByRole("heading", { name: "Commands and Menus" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(palette).toBeVisible();
    await expect(palette.locator(".command-palette-input")).toHaveValue(
      ">select all",
    );
    await expect(helpButton).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();
  });

  test("Go to Anything opens from Ctrl+P and the title-bar Command Center", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.keyboard.press("Control+P");
    const palette = page.locator(".command-palette");
    await expect(palette).toBeVisible();
    await expect(palette.locator(".command-palette-input")).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();

    await page.getByRole("button", { name: "Go", exact: true }).click();
    await page.getByRole("menuitem", { name: "Go to Anything..." }).click();
    await expect(palette).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();

    await page.getByRole("button", { name: "Go to Anything" }).click();
    await expect(palette).toBeVisible();
    await expect(
      palette.getByRole("combobox", { name: "Go to Anything" }),
    ).toBeFocused();
  });

  test("main toolbar renders with default buttons", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".main-toolbar")).toBeVisible();
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    await expect(toolbar.locator(".main-toolbar-btn[data-toolbar-item-id]")).toHaveCount(8);
    await expect(toolbar.getByRole("button", { name: "Review selection" })).toBeDisabled();
    await expect(toolbar.getByRole("button", { name: "Compare Folders" })).toBeDisabled();
    await expect(toolbar.getByRole("group", { name: "Transfer direction" })).toHaveCount(0);
  });

  test("main toolbar context menu hides the toolbar", async ({ page }) => {
    await page.goto("/");
    const toolbar = page.locator(".main-toolbar");
    const workspaceContent = page.locator(".grid-center");
    const visibleContentTop = (await workspaceContent.boundingBox())!.y;
    await toolbar.click({ button: "right" });

    const menu = page.getByRole("menu", { name: "Main toolbar options" });
    await expect(menu).toBeVisible();
    await menu.getByRole("menuitem", { name: "Hide Main Toolbar" }).click();
    await expect(toolbar).toBeHidden();
    await expect.poll(async () => (await workspaceContent.boundingBox())!.y).toBe(
      visibleContentTop - 32,
    );

    await page.getByRole("button", { name: "View", exact: true }).click();
    const viewMenu = page.locator('.dropdown-menu[aria-label="View menu"]');
    await viewMenu.getByRole("menuitem", { name: "Layout" }).click();
    await viewMenu
      .getByRole("menuitem", { name: "Toggle Main Toolbar" })
      .click();
    await expect(toolbar).toBeVisible();
    await expect.poll(async () => (await workspaceContent.boundingBox())!.y).toBe(
      visibleContentTop,
    );
  });

  test("main toolbar context menu opens Main Toolbar settings", async ({ page }) => {
    await page.goto("/");
    await page.locator(".main-toolbar").click({ button: "right" });

    const menu = page.getByRole("menu", { name: "Main toolbar options" });
    await menu
      .getByRole("menuitem", { name: "Main Toolbar Settings…" })
      .click();

    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(settings).toBeVisible();
    await expect(
      settings.getByRole("heading", { name: "Main Toolbar" }),
    ).toBeVisible();
    await expect(menu).toBeHidden();
  });

  test("Main Toolbar settings opens contextual Help and restores focus", async ({ page }) => {
    await page.goto("/");
    await page.locator(".main-toolbar").click({ button: "right" });
    await page
      .getByRole("menu", { name: "Main toolbar options" })
      .getByRole("menuitem", { name: "Main Toolbar Settings…" })
      .click();

    const settings = page.getByRole("dialog", { name: "Settings" });
    const helpButton = settings.getByRole("button", {
      name: "Open Main Toolbar help",
    });
    await helpButton.click();

    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(manual).toBeVisible();
    await expect(
      manual.getByRole("heading", { name: "Commands and Menus" }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(manual).toBeHidden();
    await expect(settings).toBeVisible();
    await expect(helpButton).toBeFocused();
  });

  test("Settings contextual Help follows the active category", async ({ page }) => {
    await page.goto("/");
    await openSettings(page);

    const settings = page.getByRole("dialog", { name: "Settings" });
    const helpButton = settings.getByRole("button", {
      name: "Open help for the active Settings category",
    });
    await helpButton.click();
    let manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(
      manual.getByRole("heading", { name: "Customizing the Layout" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(settings).toBeVisible();
    await expect(helpButton).toBeFocused();

    await settings.getByRole("button", { name: "Appearance" }).click();
    await helpButton.click();
    manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(
      manual.getByRole("heading", { name: "Appearance and Themes" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(settings.getByRole("button", { name: "Appearance", exact: true }))
      .toHaveClass(/is-active/);
    await expect(helpButton).toBeFocused();
  });

  test("toolbar button contextual Help preserves its draft", async ({ page }) => {
    await page.goto("/");
    const toolbar = page.locator(".main-toolbar");
    await toolbar.click({ button: "right" });
    await page
      .getByRole("menu", { name: "Main toolbar options" })
      .getByRole("menuitem", { name: "Customize Toolbar" })
      .click();
    await toolbar.locator(".main-toolbar-btn[data-toolbar-item-id]").first()
      .click({ button: "right" });

    const editor = page.getByRole("dialog", { name: "Edit Button" });
    const label = editor.getByRole("textbox", { name: "Label" });
    await label.fill("Unsaved contextual Help draft");
    const helpButton = editor.getByRole("button", {
      name: "Open toolbar button help",
    });
    await helpButton.click();

    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(manual).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(manual).toBeHidden();
    await expect(editor).toBeVisible();
    await expect(label).toHaveValue("Unsaved contextual Help draft");
    await expect(helpButton).toBeFocused();
  });

  test("customization mode edits only the targeted toolbar button", async ({ page }) => {
    await page.goto("/");
    const toolbar = page.locator(".main-toolbar");
    await toolbar.click({ button: "right" });
    await page
      .getByRole("menu", { name: "Main toolbar options" })
      .getByRole("menuitem", { name: "Customize Toolbar" })
      .click();

    await expect(toolbar).toHaveClass(/is-customizing/);
    await expect(toolbar.getByRole("button", { name: "Done" })).toBeVisible();

    const target = toolbar.locator(".main-toolbar-btn[data-toolbar-item-id]").first();
    const targetLabel = await target.getAttribute("aria-label");
    await target.click({ button: "right" });

    const dialog = page.getByRole("dialog", { name: "Edit Button" });
    await expect(dialog).toBeVisible();
  await dialog.locator("..").click({ position: { x: 4, y: 4 } });
  await expect(dialog).toBeVisible();
    await expect(dialog.locator(".toolbar-button-dialog-subtitle")).toHaveText(targetLabel!);
    await expect(dialog.getByLabel("Toolbar action target")).toContainText("Tycho command");
    await dialog.getByLabel("Toolbar action target").click();
    await page.getByRole("option", { name: "Executable" }).click();
    await expect(dialog.getByRole("textbox", { name: "Windows executable" })).toBeVisible();
    await expect(dialog.getByLabel("Arguments, one per line")).toBeVisible();
    const workingDirectory = dialog.getByRole("textbox", { name: "Working directory", exact: true });
    await expect(workingDirectory).toBeVisible();
    await expect(dialog.getByText("Local approval required before first run")).toBeVisible();
    const argumentVariables = dialog.getByLabel("Argument template variables");
    const workingDirectoryVariables = dialog.getByLabel("Working directory template variables");
    await expect(argumentVariables.getByRole("button")).toHaveCount(16);
    await expect(workingDirectoryVariables.getByRole("button")).toHaveCount(7);
    await argumentVariables.getByRole("button", { name: /\$\{selectedPaths\}/ }).click();
    await expect(dialog.getByLabel("Arguments, one per line")).toHaveValue("${selectedPaths}");
    await workingDirectoryVariables.getByRole("button", { name: /\$\{activePath\}/ }).click();
    await expect(workingDirectory).toHaveValue("${activePath}");
    await dialog.getByLabel("Toolbar action target").click();
    await page.getByRole("option", { name: "Plugin command" }).click();
    await expect(dialog.getByRole("textbox", { name: "Plugin command ID" })).toHaveValue(/personal\.toolbar\./);
    const variableButtons = dialog.locator(".toolbar-button-variable");
    await expect(variableButtons).toHaveCount(8);
    await expect(dialog.getByText("Advanced", { exact: true })).toBeVisible();
    const variableTextMetrics = await variableButtons.evaluateAll((buttons) =>
      buttons.map((button) => {
        const style = getComputedStyle(button);
        return `${style.fontSize}/${style.lineHeight}`;
      }),
    );
    expect(new Set(variableTextMetrics).size).toBe(1);
    const script = dialog.getByRole("textbox", { name: "Button Lua script" });
    await dialog.getByRole("button", { name: /context\.selectionCount/ }).click();
    await dialog.getByRole("button", { name: /context\.workspaceName/ }).click();
    await expect(script).toHaveValue("context.selectionCountcontext.workspaceName");
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await toolbar.getByRole("button", { name: "Done" }).click();
    await expect(toolbar).not.toHaveClass(/is-customizing/);
  });

  test("focused button editor saves and approves an executable action", async ({ page }) => {
    await page.goto("/");
    const invocations: Array<{ command: string; args: unknown }> = [];
    await page.evaluate(() => {
      const calls: Array<{ command: string; args: unknown }> = [];
      const invoke = async (command: string, args?: unknown) => {
        calls.push({ command, args });
        if (command === "approve_toolbar_executable") return undefined;
        throw new Error(`Unexpected command: ${command}`);
      };
      (window as typeof window & {
        __toolbarTestCalls: typeof calls;
        __TAURI_INTERNALS__: { invoke: typeof invoke };
      }).__toolbarTestCalls = calls;
      (window as typeof window & { __TAURI_INTERNALS__: { invoke: typeof invoke } }).__TAURI_INTERNALS__ = { invoke };
    });

    const toolbar = page.locator(".main-toolbar");
    await toolbar.click({ button: "right" });
    await page.getByRole("menu", { name: "Main toolbar options" })
      .getByRole("menuitem", { name: "Customize Toolbar" })
      .click();
    const target = toolbar.locator(".main-toolbar-btn[data-toolbar-item-id]").first();
    await target.click({ button: "right" });

    const dialog = page.getByRole("dialog", { name: "Edit Button" });
    await dialog.getByLabel("Toolbar action target").click();
    await page.getByRole("option", { name: "Executable" }).click();
    await dialog.getByRole("textbox", { name: "Windows executable" }).fill("C:\\Program Files\\Sublime Text\\sublime_text.exe");
    await dialog.getByLabel("Arguments, one per line").fill("${selectedPaths}");
    await dialog.getByRole("button", { name: /Save(?: and Close)?/, exact: true }).click();
    await expect(dialog).toBeVisible();

    const calls = await page.evaluate(() => (window as typeof window & {
      __toolbarTestCalls: Array<{ command: string; args: unknown }>;
    }).__toolbarTestCalls);
    invocations.push(...calls);
    expect(invocations).toHaveLength(1);
    expect(invocations[0].command).toBe("approve_toolbar_executable");

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await target.click({ button: "right" });
    const reopened = page.getByRole("dialog", { name: "Edit Button" });
    await expect(reopened.getByLabel("Toolbar action target")).toContainText("Executable");
    await expect(reopened.getByLabel("Arguments, one per line")).toHaveValue("${selectedPaths}");
  });

  test("button editor remembers Save or Save and Close as its primary action", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const invoke = async (command: string) => {
        if (command === "read_toolbar_lua_action") return "";
        if (command === "write_toolbar_lua_action") return undefined;
        throw new Error(`Unexpected command: ${command}`);
      };
      (window as typeof window & { __TAURI_INTERNALS__: { invoke: typeof invoke } }).__TAURI_INTERNALS__ = { invoke };
    });

    const toolbar = page.locator(".main-toolbar");
    await toolbar.click({ button: "right" });
    await page.getByRole("menu", { name: "Main toolbar options" })
      .getByRole("menuitem", { name: "Customize Toolbar" })
      .click();
    const target = toolbar.locator(".main-toolbar-btn[data-toolbar-item-id]").first();
    await target.click({ button: "right" });

    let dialog = page.getByRole("dialog", { name: "Edit Button" });
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "More save options" }).click();
    await dialog.getByRole("menu", { name: "Save options" })
      .getByRole("menuitem", { name: "Save and Close" })
      .click();
    await expect(dialog).toBeHidden();

    await target.click({ button: "right" });
    dialog = page.getByRole("dialog", { name: "Edit Button" });
    await expect(dialog.getByRole("button", { name: "Save and Close", exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "More save options" }).click();
    await dialog.getByRole("menu", { name: "Save options" })
      .getByRole("menuitem", { name: "Save", exact: true })
      .click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Save", exact: true })).toBeVisible();
  });

  test("Help menu opens the keyboard shortcut reference", async ({ page }) => {
    await page.goto("/");

    await page
      .locator(".header-menu")
      .getByRole("button", { name: "Help", exact: true })
      .click();
    await page.getByRole("menuitem", { name: "Keyboard Shortcuts" }).click();

    const dialog = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
    await expect(dialog).toBeVisible();
    const newFolderShortcutRow = dialog
      .locator(".keyboard-shortcuts-row")
      .filter({ hasText: "New Folder" });
    await expect(newFolderShortcutRow).toContainText("Ctrl+Shift+N");

    const helpButton = dialog.getByRole("button", {
      name: "Open Keyboard Shortcuts help",
    });
    await helpButton.click();
    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(
      manual.getByRole("heading", { name: "Keyboard Reference" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(helpButton).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("Help menu opens the searchable user manual", async ({ page }) => {
    await page.goto("/");

    await page
      .locator(".header-menu")
      .getByRole("button", { name: "Help", exact: true })
      .click();
    await page.getByRole("menuitem", { name: "User Manual" }).click();

    const dialog = page.getByRole("dialog", { name: "User Manual" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Getting Started" }))
      .toBeVisible();

    await dialog.getByRole("searchbox", { name: "Search user manual" })
      .fill("Lua contributions");
    await dialog.getByRole("button", { name: /Commands and Menus/ }).click();
    await expect(dialog.getByRole("heading", { name: "Main toolbar" }))
      .toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Lua 5.4 Reference Manual" }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("Help menu opens build information in the About dialog", async ({
    page,
  }) => {
    await page.goto("/");

    await page
      .locator(".header-menu")
      .getByRole("button", { name: "Help", exact: true })
      .click();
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
    await expect(dialog.getByText("CompareCraft", { exact: true })).toBeVisible();
    await expect(dialog.getByText(/^\d+\.\d+\.\d+ · (?:[a-f0-9]{12}|local UI)$/)).toBeVisible();
    await expect(dialog.getByText("License", { exact: true })).toBeVisible();
    await expect(
      dialog.getByText("GPL-3.0-only", { exact: true }),
    ).toBeVisible();
    const notice = dialog.getByText("CompareCraft — MIT License", { exact: true });
    await notice.click();
    await expect(dialog.getByText(/Copyright \(c\) 2026 CompareCraft contributors/)).toBeVisible();
    await notice.click();

    const helpButton = dialog.getByRole("button", {
      name: "Open About Tycho help",
    });
    await helpButton.click();
    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(
      manual.getByRole("heading", { name: "Getting Started" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(helpButton).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("main toolbar editor validates and persists a schema-version 1 tree", async ({
    page,
  }) => {
    await page.goto("/");

    await openSettings(page);
    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(settings).toBeVisible();
    await settings.getByRole("button", { name: "Main Toolbar" }).click();

    await settings.getByLabel("Main toolbar button display").click();
    await page.getByRole("option", { name: "Icons and labels" }).click();

    const addToolbar = settings.getByRole("toolbar", { name: "Add toolbar item" });
    await addToolbar.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(settings.getByRole("treeitem", { name: /New menu/ })).toBeVisible();
    await addToolbar.getByRole("button", { name: "Button", exact: true }).click();
    await expect(settings.getByRole("treeitem", { name: /New action/ })).toBeVisible();
    await expect(settings.getByText("Item ID", { exact: true })).toHaveCount(0);
    await settings.getByLabel("Label").fill("Open active path");
    const preview = settings.getByRole("group", { name: "Main Toolbar draft preview" });
    await expect(preview).toContainText("Open active path");
    await expect(preview.getByRole("button")).toHaveCount(0);
    const iconTrigger = settings.getByRole("button", {
      name: "Choose product icon",
    });
    await iconTrigger.click();
    const iconPicker = page.getByRole("dialog", { name: "Choose product icon" });
    const iconSearch = iconPicker.getByRole("searchbox", {
      name: "Search product icons",
    });
    await expect(iconSearch).toBeFocused();
    const iconHelpButton = iconPicker.getByRole("button", {
      name: "Open Product Icon help",
    });
    await iconHelpButton.click();
    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(
      manual.getByRole("heading", { name: "Commands and Menus" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(iconPicker).toBeVisible();
    await expect(iconHelpButton).toBeFocused();
    await iconSearch.fill("terminal-power");
    await iconPicker.getByRole("button", { name: "terminal-powershell" }).click();
    await expect(iconTrigger).toContainText("terminal-powershell");

    await iconTrigger.click();
    await iconPicker.getByRole("searchbox", { name: "Search product icons" }).fill("not-an-icon");
    await expect(iconPicker.getByText("No matching icons")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(iconPicker).toBeHidden();
    await expect(iconTrigger).toBeFocused();

    await settings.getByLabel("Toolbar action target").click();
    await page.getByRole("option", { name: "Executable" }).click();
    await expect(settings.getByText("Local approval required before first run")).toBeVisible();
    await expect(settings.getByText(/Approval is remembered for this profile/)).toBeVisible();
    await expect(settings.getByText("Choose at least one platform executable.")).toBeVisible();
    await expect(settings.getByRole("button", { name: "Apply Item Changes" })).toBeDisabled();

    await settings.getByRole("textbox", { name: "Windows executable" }).fill("C:\\Tools\\open.exe");
    await settings.getByLabel("Arguments, one per line").fill("${activePath");
    await expect(settings.getByText("Argument 1: Template variable is not closed.")).toBeVisible();
    await settings.getByLabel("Arguments, one per line").fill("${activePath}");
    await settings.getByRole("button", { name: "Apply Item Changes" }).click();

    await settings.getByRole("button", { name: "Export", exact: true }).click();
    const exported = settings.getByLabel("Toolbar configuration JSON");
    await expect(exported).toHaveValue(/"schemaVersion": 1/);
    await expect(exported).toHaveValue(/"label": "Open active path"/);
    await exported.fill('{"schemaVersion":1,"enabled":true,"displayMode":"iconOnly","items":[{"kind":"button","id":"broken","label":"","icon":null,"enabled":true,"action":{"kind":"tychoCommand","commandId":"file.refresh"}}]}');
    await settings.getByRole("button", { name: "Import", exact: true }).click();
    await expect(settings.getByText("Import contains invalid or unsupported toolbar fields.")).toBeVisible();

    await settings.getByLabel("Close settings").click();

    const labeledButtons = page.locator(
      ".main-toolbar > .main-toolbar-btn-with-label",
    );
    await expect(labeledButtons).toHaveCount(9);
    const toolbarGeometry = await labeledButtons.evaluateAll((buttons) =>
      buttons.map((button, index) => {
        const bounds = button.getBoundingClientRect();
        const labelBounds = button
          .querySelector(".main-toolbar-btn-label")
          ?.getBoundingClientRect();
        const nextBounds = buttons[index + 1]?.getBoundingClientRect();
        return {
          width: bounds.width,
          labelContained:
            !labelBounds ||
            (labelBounds.left >= bounds.left && labelBounds.right <= bounds.right),
          overlapsNext: Boolean(nextBounds && bounds.right > nextBounds.left),
        };
      }),
    );
    expect(toolbarGeometry.every(({ width }) => width > 26)).toBe(true);
    expect(toolbarGeometry.every(({ labelContained }) => labelContained)).toBe(true);
    expect(toolbarGeometry.some(({ overlapsNext }) => overlapsNext)).toBe(false);

    await page.reload();
    const persistedToolbar = await page.evaluate(() => {
      const settings = JSON.parse(localStorage.getItem("tycho:settings") ?? "{}");
      return settings.mainToolbarConfig;
    });
    expect(persistedToolbar.schemaVersion).toBe(1);
    expect(persistedToolbar.displayMode).toBe("iconAndLabel");
    expect(persistedToolbar.items.at(-1).children[0]).toMatchObject({
      label: "Open active path",
      icon: "terminal-powershell",
      action: {
        kind: "executable",
        executables: { windows: "C:\\Tools\\open.exe" },
        arguments: ["${activePath}"],
      },
    });
  });

  test("custom toolbar menus support nested keyboard navigation and command routing", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("tycho:settings", JSON.stringify({
        version: 21,
        mainToolbarConfig: {
        schemaVersion: 1,
        enabled: true,
        displayMode: "iconAndLabel",
        items: [
          {
            kind: "menu",
            id: "tools",
            label: "Tools",
            icon: "tools",
            enabled: true,
            children: [
              {
                kind: "button",
                id: "tools.refresh",
                label: "Refresh here",
                icon: "refresh",
                enabled: true,
                action: { kind: "tychoCommand", commandId: "file.refresh" },
              },
              { kind: "separator", id: "tools.separator" },
              {
                kind: "menu",
                id: "tools.more",
                label: "More",
                icon: null,
                enabled: true,
                children: [
                  {
                    kind: "menu",
                    id: "tools.more.advanced",
                    label: "Advanced",
                    icon: null,
                    enabled: true,
                    children: [
                      {
                        kind: "button",
                        id: "tools.new-folder",
                        label: "Create folder",
                        icon: "new-folder",
                        enabled: true,
                        action: { kind: "tychoCommand", commandId: "file.newFolder" },
                      },
                      {
                        kind: "button",
                        id: "tools.missing-plugin",
                        label: "Unavailable plugin action",
                        icon: null,
                        enabled: true,
                        action: { kind: "pluginCommand", commandId: "plugin.missing" },
                      },
                    ],
                  },
                ],
              },
              {
                kind: "button",
                id: "tools.executable",
                label: "External tool",
                icon: null,
                enabled: true,
                action: {
                  kind: "executable",
                  executables: {
                    windows: "C:\\Tools\\tool.exe",
                    linux: "/usr/bin/tool",
                    macos: "/Applications/Tool.app/Contents/MacOS/tool",
                  },
                  arguments: [],
                  workingDirectory: null,
                },
              },
            ],
          },
        ],
        },
      }));
    });
    await page.goto("/");

    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    await expect(toolbar).toBeVisible();
    const trigger = page.getByRole("button", { name: "Tools", exact: true });
    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const toolsMenu = page.getByRole("menu", { name: "Tools menu" });
    await expect(toolsMenu).toBeVisible();
    await expect(toolsMenu.getByRole("separator")).toHaveCount(1);
    const executable = toolsMenu.getByRole("menuitem", { name: "External tool" });
    await expect(executable).toHaveAttribute("aria-disabled", "false");
    await executable.click();
    await expect(page.getByText("Executable actions are available in the desktop app.")).toBeVisible();

    await trigger.click();
  await page.mouse.move(0, 0);
    const more = toolsMenu.getByRole("menuitem", { name: "More" });
    await expect(more).toHaveAttribute("aria-haspopup", "menu");
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("ArrowDown");
    await expect(more).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(more).toHaveAttribute("aria-expanded", "true");
    const moreMenu = page.getByRole("menu", { name: "More menu" });
    await expect(moreMenu).toBeVisible();
    const advanced = moreMenu.getByRole("menuitem", { name: "Advanced" });
    await expect(advanced).toBeFocused();
    await expect(advanced).toHaveAttribute("aria-haspopup", "menu");
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("ArrowRight");
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    const advancedMenu = page.getByRole("menu", { name: "Advanced menu" });
    await expect(advancedMenu).toBeVisible();
    const unavailable = advancedMenu.getByRole("menuitem", {
      name: "Unavailable plugin action",
    });
    await expect(unavailable).toHaveAttribute("aria-disabled", "true");
    await expect(unavailable).toHaveAttribute(
      "aria-description",
      "Plugin command is unavailable until its provider is loaded.",
    );
    await page.keyboard.press("ArrowLeft");
    await expect(advancedMenu).toBeHidden();
    await expect(advanced).toBeFocused();
    await advanced.press("ArrowRight");
    await advancedMenu.getByRole("menuitem", { name: "Create folder" }).click();
    await expect(page.locator(".file-list-operation-dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(toolsMenu).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("narrow main toolbar moves later items into accessible overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 520, height: 720 });
    await page.addInitScript(() => {
      localStorage.setItem("tycho:settings", JSON.stringify({
        version: 21,
        mainToolbarConfig: {
        schemaVersion: 1,
        enabled: true,
        displayMode: "iconAndLabel",
        items: Array.from({ length: 12 }, (_, index) => ({
          kind: "button",
          id: `overflow.${index}`,
          label: `Toolbar action ${index + 1}`,
          icon: "refresh",
          enabled: true,
          action: { kind: "tychoCommand", commandId: "view.toggleSplit" },
        })),
        },
      }));
    });
    await page.goto("/");

    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    const overflow = toolbar.getByRole("button", { name: "More toolbar items" });
    await expect(overflow).toBeVisible();
    expect(
      await toolbar.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);

    const firstAction = toolbar.getByRole("button", { name: "Toolbar action 1" });
    await expect(firstAction).toBeEnabled();
    await firstAction.focus();
    await expect(firstAction).toBeFocused();
    await page.keyboard.press("End");
    await expect(overflow).toBeFocused();
    await overflow.click();
    const menu = page.getByRole("menu", { name: "More toolbar items" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Toolbar action 12" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(overflow).toBeFocused();
  });

  test("a 256-item toolbar remains contained and exposes final items through overflow", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 520, height: 720 });
    await page.addInitScript(() => {
      localStorage.setItem("tycho:settings", JSON.stringify({
        version: 21,
        mainToolbarConfig: {
          schemaVersion: 1,
          enabled: true,
          displayMode: "iconAndLabel",
          items: Array.from({ length: 256 }, (_, index) => ({
            kind: "button",
            id: `maximum.${index}`,
            label: `Maximum toolbar action ${index + 1}`,
            icon: "refresh",
            enabled: true,
            action: { kind: "tychoCommand", commandId: "file.refresh" },
          })),
        },
      }));
    });
    await page.goto("/");

    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    const overflow = toolbar.getByRole("button", { name: "More toolbar items" });
    await expect(overflow).toBeVisible();
    expect(
      await toolbar.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);

    const finalItem = page.getByRole("menuitem", {
      name: "Maximum toolbar action 256",
    });
    const latencySamples: number[] = [];
    for (let sample = 0; sample < 5; sample += 1) {
      const started = await page.evaluate(() => performance.now());
      await overflow.click();
      await expect(finalItem).toBeVisible();
      latencySamples.push(
        await page.evaluate((start) => performance.now() - start, started),
      );
      await page.keyboard.press("Escape");
      await expect(finalItem).toBeHidden();
      await expect(overflow).toBeFocused();
    }
    const sortedSamples = [...latencySamples].sort((left, right) => left - right);
    const median = sortedSamples[Math.floor(sortedSamples.length / 2)];
    const telemetry = { latencySamplesMs: latencySamples, medianMs: median };
    testInfo.annotations.push({
      type: "toolbar-overflow-performance",
      description: JSON.stringify(telemetry),
    });
    await testInfo.attach("toolbar-overflow-performance.json", {
      body: JSON.stringify(telemetry, null, 2),
      contentType: "application/json",
    });
    console.log("256-item toolbar overflow telemetry", telemetry);
  });
});
