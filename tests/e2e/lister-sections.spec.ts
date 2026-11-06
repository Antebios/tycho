import { expect, test, type Locator, type Page } from "@playwright/test";
import { openSettings } from "./helpers/settings";

async function installMockTauri(
  page: Page,
  initialPath = "/",
  windowPlatformInfo?: { platform: "linux"; tiledCompositor: boolean },
) {
  await page.addInitScript((args: {
    path: string;
    windowPlatformInfo?: { platform: "linux"; tiledCompositor: boolean };
  }) => {
    const { path, windowPlatformInfo } = args;
    if (!localStorage.getItem("tycho:workspace-state")) {
      localStorage.setItem(
        "tycho:workspace-state",
        JSON.stringify({
          version: 6,
          tabs: [
            {
              id: "primary-root",
              path,
              presentation: { itemSeparation: "sections" },
            },
          ],
          activeTabId: "primary-root",
          selectedPath: path,
          split: null,
        }),
      );
    }

    const entries = [
      { name: "archive", path: "/archive", isDirectory: true, hidden: false, size: 0, modified: 1 },
      { name: "documents", path: "/documents", isDirectory: true, hidden: false, size: 0, modified: 2 },
      { name: "alpha.txt", path: "/alpha.txt", isDirectory: false, hidden: false, size: 10, modified: 3 },
      { name: "beta.txt", path: "/beta.txt", isDirectory: false, hidden: false, size: 20, modified: 4 },
      { name: ".secret", path: "/.secret", isDirectory: false, hidden: true, size: 5, modified: 5 },
    ];
    const archiveEntries = [
      { name: "notes", path: "/archive/notes", isDirectory: true, hidden: false, size: 0, modified: 5 },
      { name: "log.txt", path: "/archive/log.txt", isDirectory: false, hidden: false, size: 30, modified: 6 },
    ];
    const trashEntries = [
      {
        name: "draft.txt",
        path: "tycho://trash-item/item-1",
        isDirectory: false,
        hidden: false,
        size: 40,
        modified: 7,
        created: 6,
        originalPath: "/workspace/draft.txt",
        trashId: "item-1",
        isTrashed: true,
      },
    ];

    const invoke = async (command: string, args?: { path?: string }) => {
      if (command === "get_window_platform_info" && windowPlatformInfo) {
        return windowPlatformInfo;
      }
      if (command === "plugin:window|is_maximized") return false;
      if (command === "plugin:event|listen") return 1;
      if (command === "plugin:event|unlisten") return;
      if (command === "read_dir_tree") {
        const path = args?.path ?? "/";
        return { name: "root", path, isDirectory: true, children: [] };
      }
      if (command === "list_directory") {
        const path = args?.path ?? "/";
        return {
          path,
          entries: path === "/archive" ? archiveEntries : entries,
        };
      }
      if (command === "list_trash") {
        return { path: "tycho://trash", entries: trashEntries };
      }
      throw new Error(`Unsupported invoke command: ${command}`);
    };
    let callbackId = 0;
    (window as typeof window & { __TAURI_INTERNALS__: unknown })
      .__TAURI_INTERNALS__ = {
        invoke,
        transformCallback: () => ++callbackId,
        ...(windowPlatformInfo
          ? { metadata: { currentWindow: { label: "main" } } }
          : {}),
      };
    if (windowPlatformInfo) {
      (window as typeof window & {
        __TAURI_EVENT_PLUGIN_INTERNALS__: unknown;
      }).__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
    }
  }, { path: initialPath, windowPlatformInfo });
}

async function installBalancedListerSettings(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tycho:settings",
      JSON.stringify({
        version: 13,
        listerControlLayout: "balanced",
        listerControlVisibility: "expanded",
      }),
    );
  });
}

async function installSectionFocusListerSettings(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tycho:settings",
      JSON.stringify({
        version: 13,
        listerControlLayout: "section-focus",
        listerControlVisibility: "expanded",
      }),
    );
  });
}

async function installInspectorListerSettings(
  page: Page,
  visibility: "minimal" | "standard" | "expanded" = "expanded",
) {
  await page.addInitScript((controlVisibility) => {
    localStorage.setItem(
      "tycho:settings",
      JSON.stringify({
        version: 13,
        listerControlLayout: "inspector",
        listerControlVisibility: controlVisibility,
      }),
    );
  }, visibility);
}

async function installExpandedListerSettings(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tycho:settings",
      JSON.stringify({
        version: 13,
        listerControlLayout: "balanced",
        listerControlVisibility: "expanded",
      }),
    );
  });
}

async function installMinimalListerSettings(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tycho:settings",
      JSON.stringify({ version: 13, listerControlVisibility: "minimal" }),
    );
  });
}

async function installListerSettings(
  page: Page,
  settings: Record<string, string>,
) {
  await page.addInitScript((storedSettings) => {
    localStorage.setItem(
      "tycho:settings",
      JSON.stringify({ version: 13, ...storedSettings }),
    );
  }, settings);
}

async function revealPresentationControl(pane: Locator, name: string) {
  let control = pane.getByRole("button", { name });
  if (await control.isVisible()) return control;

  const moreOptions = pane.getByRole("button", {
    name: "More presentation options",
  });
  if ((await moreOptions.getAttribute("aria-expanded")) !== "true") {
    await moreOptions.click();
  }

  control = pane.getByRole("button", { name });
  await expect(control).toBeVisible();
  return control;
}

test("section headers collapse groups without changing file operation indices", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  const directories = page.getByRole("button", { name: /Directories/ });
  const files = page.getByRole("button", { name: /Files/ });

  await expect(directories).toHaveAttribute("aria-expanded", "true");
  await expect(files).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".lister-section-header-row")).toHaveCount(2);
  await expect(page.locator(".lister-section-header-row").first()).toContainText(
    "Directories",
  );
  await expect(
    page.locator(".lister-section-header-row").first().locator(".lister-section-count"),
  ).toHaveText("2");
  await expect(page.locator(".lister-section-header-row").nth(1)).toContainText(
    "Files",
  );
  await expect(
    page.locator(".lister-section-header-row").nth(1).locator(".lister-section-count"),
  ).toHaveText("2");

  await expect(page.locator('[data-file-path="/archive"]')).toHaveAttribute(
    "data-row-index",
    "0",
  );
  await expect(page.locator('[data-file-path="/alpha.txt"]')).toHaveAttribute(
    "data-row-index",
    "2",
  );

  await directories.click();

  await expect(directories).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator('[data-file-path="/archive"]')).toHaveCount(0);
  await expect(page.locator('[data-file-path="/documents"]')).toHaveCount(0);
  await expect(page.locator('[data-file-path="/alpha.txt"]')).toHaveAttribute(
    "data-row-index",
    "2",
  );
  await expect(page.locator('[data-file-path="/beta.txt"]')).toHaveAttribute(
    "data-row-index",
    "3",
  );
});

test("primary Tree groups every level without treating group rows as files", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await palette.locator(".command-palette-input").fill(">file lister tree");
  await palette.getByRole("option", { name: "File Lister: Tree View" }).click();

  const rootGroups = page.locator('.content-tree-group-row[data-tree-depth="0"]');
  await expect(rootGroups).toHaveCount(2);
  await expect(page.locator('table[aria-label="File tree"]')).toBeVisible();
  await expect(rootGroups.nth(0)).toContainText("Directories2");
  await expect(rootGroups.nth(1)).toContainText("Files2");
  await expect(rootGroups.nth(0)).toHaveAttribute(
    "aria-label",
    "Directories: 2 items",
  );
  await expect(rootGroups.nth(0)).not.toHaveAttribute("data-file-entry", "");
  await rootGroups.nth(0).dispatchEvent("contextmenu", {
    clientX: 280,
    clientY: 220,
  });
  await expect(page.locator(".tree-context-menu:visible")).toHaveCount(0);
  const groupBox = await rootGroups.nth(0).boundingBox();
  if (!groupBox) throw new Error("Tree group row is not visible");
  await page.mouse.move(groupBox.x + 30, groupBox.y + groupBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(groupBox.x + 70, groupBox.y + groupBox.height / 2, {
    steps: 4,
  });
  await expect(page.locator(".file-drag-ghost")).toHaveCount(0);
  await expect(rootGroups.nth(0)).not.toHaveClass(/is-file-dragging/);
  await page.mouse.up();

  const archiveRow = page.locator('[data-file-path="/archive"]');
  const archiveDisclosure = archiveRow.getByRole("button", {
    name: "Expand archive",
  });
  await expect(archiveRow).toHaveAttribute("aria-level", "2");
  await expect(archiveRow).toHaveAttribute("aria-expanded", "false");
  await archiveDisclosure.click();
  await expect(
    archiveRow.getByRole("button", { name: "Collapse archive" }),
  ).toHaveAttribute("aria-expanded", "true");
  const treeStatus = page.locator("[data-tree-announcement]");
  await expect(treeStatus).toHaveText("Expanded archive");
  const nestedGroups = page.locator('.content-tree-group-row[data-tree-depth="2"]');
  await expect(nestedGroups).toHaveCount(2);
  await expect(nestedGroups.nth(0)).toContainText("Directories1");
  await expect(nestedGroups.nth(1)).toContainText("Files1");

  const alphaRow = page.locator('[data-file-path="/alpha.txt"]');
  const documentsRow = page.locator('[data-file-path="/documents"]');
  await alphaRow.click();
  await page.keyboard.press("ArrowUp");
  await expect(documentsRow).toHaveClass(/selected/);
  await expect(rootGroups.nth(1)).not.toHaveClass(/selected/);
  await expect(treeStatus).toHaveText("Selected documents");
});

test("Go to Anything completes a typed absolute path with Tab", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");
  await page.keyboard.press("Control+P");

  const palette = page.locator(".command-palette");
  const input = palette.locator(".command-palette-input");
  await input.fill("/doc");
  await expect(
    palette.getByRole("option", { name: /Folder documents/ }),
  ).toBeVisible();

  await input.press("Tab");
  await expect(input).toHaveValue("/documents");
});

test("Layout popover exposes workspace controls when the workspace row is hidden", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await installMockTauri(page, "/workspace");
  await page.goto("/");

  await expect(page.locator(".workspace-toolbar")).toHaveCount(0);
  await page.getByRole("button", { name: "Layout", exact: true }).click();
  const layoutPopover = page.getByRole("dialog", { name: "Layout" });
  await expect(layoutPopover).toBeVisible();
  const layoutSelect = layoutPopover.getByRole("button", {
    name: "File lister control layout",
  });
  await layoutSelect.click();

  const balancedOption = page.getByRole("option", { name: "Balanced" });
  await expect(balancedOption).toBeVisible();
  await balancedOption.click();

  await expect(layoutSelect).toHaveText("Balanced");
  await expect(page.locator(".lister-chrome")).toHaveAttribute(
    "data-lister-layout",
    "balanced",
  );
});

test("workspace toolbar fills its header and keeps overflow controls visible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await installMockTauri(page);
  await page.addInitScript(() => {
    localStorage.setItem("tycho:settings", JSON.stringify({
      version: 13,
      workspaceToolbarConfig: { enabled: true, hidden: [] },
    }));
  });
  await page.goto("/");

  const toolbar = page.getByRole("toolbar", { name: "Workspace display controls" });
  const more = toolbar.getByRole("button", { name: "More workspace display controls" });
  await expect(toolbar.getByRole("group")).toHaveCount(4);
  await expect(more).toHaveCount(0);

  await page.setViewportSize({ width: 600, height: 900 });
  await expect(more).toBeVisible();
  await more.click();
  const overflow = page.getByRole("group", { name: "Additional workspace display controls", exact: true });
  await expect(overflow).toBeVisible();
  await expect(overflow.getByRole("group")).toHaveCount(3);
  await page.screenshot({ path: test.info().outputPath("workspace-toolbar-narrow.png") });
  const layout = overflow.getByRole("button", { name: "File lister control layout" });
  await expect(layout).toBeFocused();
  await layout.click();
  await layout.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(overflow).toBeVisible();
  await layout.click();
  await page.getByRole("option", { name: "Balanced", exact: true }).click();
  await expect(layout).toHaveText("Balanced");
  await expect(overflow).toBeVisible();
  await layout.press("Escape");
  await expect(overflow).toHaveCount(0);
  await expect(more).toBeFocused();

  await more.click();
  await page.locator(".file-list-tabs").first().click();
  await expect(overflow).toHaveCount(0);

  await page.setViewportSize({ width: 1800, height: 900 });
  await expect(toolbar.getByRole("group")).toHaveCount(4);
  await expect(more).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("workspace-toolbar-wide.png") });
});

test("compact toolbar placement keeps the title-bar menu and split control available", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await page.goto("/");
  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog.getByRole("button", { name: "Main Toolbar" }).click();
  await dialog.getByRole("button", { name: "Main toolbar placement" }).click();
  await page
    .getByRole("option", { name: "Compact — in the title bar" })
    .click();
  await dialog.locator(".settings-dialog-close").click();

  const compactToolbar = page.locator(".workspace-header .main-toolbar.is-compact");
  await expect(compactToolbar).toBeVisible();
  await expect(page.locator(".workspace-shell")).toHaveCSS(
    "--main-toolbar-height",
    "0px",
  );
  await expect(
    page.getByRole("button", { name: "View", exact: true }),
  ).toBeVisible();
  await expect(
    compactToolbar.getByRole("button", { name: "Split vertically" }),
  ).toBeVisible();
});

test("Linux window controls default to compositor detection and honor Show/Hide", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace", {
    platform: "linux",
    tiledCompositor: true,
  });
  await page.goto("/");

  await expect(page.locator(".window-controls")).toHaveCount(0);
  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog.getByRole("button", { name: "Main Toolbar" }).click();
  const controlsMode = dialog.getByRole("button", { name: "Window controls" });

  await expect(controlsMode).toHaveText("Auto");
  await controlsMode.click();
  await page.getByRole("option", { name: "Show", exact: true }).click();
  await expect(page.locator(".window-controls")).toBeVisible();

  await controlsMode.click();
  await page.getByRole("option", { name: "Hide", exact: true }).click();
  await expect(page.locator(".window-controls")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const settings = JSON.parse(localStorage.getItem("tycho:settings") ?? "{}");
        return settings.windowControlsMode;
      }),
    )
    .toBe("hide");
});

test("Linux Auto keeps custom window controls on non-tiling desktops", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace", {
    platform: "linux",
    tiledCompositor: false,
  });
  await page.goto("/");

  await expect(page.locator(".window-controls")).toBeVisible();
  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog.getByRole("button", { name: "Main Toolbar" }).click();
  await expect(dialog.getByRole("button", { name: "Window controls" })).toHaveText(
    "Auto",
  );
});

test("Settings layout cards update selected state and live chrome without changing tab presentation", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await page.goto("/");

  await expect(page.locator(".lister-section-header-row")).toHaveCount(2);
  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog.getByRole("button", { name: "File Lister" }).click();

  for (const layout of [
    { label: "Clean", value: "clean", previewPart: "capsules" },
    { label: "Balanced", value: "balanced", previewPart: "command-bar" },
    {
      label: "Section Focus",
      value: "section-focus",
      previewPart: "section-sort",
    },
    { label: "Inspector", value: "inspector", previewPart: "rail" },
  ]) {
    const layoutCard = dialog.locator(".lister-layout-option", {
      hasText: layout.label,
    });
    await expect(
      layoutCard.locator(
        `[data-lister-layout-preview="${layout.value}"][aria-hidden="true"]`,
      ),
    ).toHaveCount(1);
    await expect(
      layoutCard.locator(`[data-lister-preview-part="${layout.previewPart}"]`),
    ).toHaveCount(1);
    await layoutCard.getByRole("radio", { name: layout.label }).check();
    await expect(layoutCard).toHaveClass(/is-selected/);
    await expect(page.locator(".lister-chrome")).toHaveAttribute(
      "data-lister-layout",
      layout.value,
    );
  }

  await expect(page.locator(".lister-section-header-row")).toHaveCount(2);

  await dialog.locator(".settings-dialog-close").click();
  await page.reload();
  await expect(page.locator(".lister-chrome-inspector")).toBeVisible();
  await expect(page.locator(".lister-section-header-row")).toHaveCount(2);
});

test("Settings layout cards support keyboard selection", async ({ page }) => {
  await installMockTauri(page, "/workspace");
  await page.goto("/");

  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog.getByRole("button", { name: "File Lister" }).click();

  const clean = dialog.getByRole("radio", { name: "Clean" });
  const balanced = dialog.getByRole("radio", { name: "Balanced" });
  await clean.focus();
  await page.keyboard.press("ArrowRight");

  await expect(balanced).toBeFocused();
  await expect(balanced).toBeChecked();
  await expect(page.locator(".lister-chrome")).toHaveAttribute(
    "data-lister-layout",
    "balanced",
  );
});

test("File Lister profiles restore chrome and tab presentation through export/import", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await installMockTauri(page, "/workspace");
  await page.goto("/");

  await openSettings(page);
  const settingsDialog = page.locator(".settings-dialog");
  await settingsDialog.getByRole("button", { name: "File Lister" }).click();
  await settingsDialog.getByRole("radio", { name: "Inspector" }).check();
  await settingsDialog
    .getByRole("radiogroup", { name: "File lister control visibility" })
    .getByRole("radio", { name: "Expanded" })
    .check();
  await settingsDialog.locator(".settings-dialog-close").click();
  await expect(page.locator(".lister-chrome-inspector")).toBeVisible();
  await expect(page.locator(".lister-section-header-row")).toHaveCount(2);

  const filter = page.getByRole("searchbox", { name: "Filter file list" });
  await filter.fill("alpha");
  await page
    .locator(".lister-inspector-columns")
    .getByRole("checkbox", { name: "Created" })
    .check();
  await expect(page.locator('[data-file-path="/beta.txt"]')).toHaveCount(0);
  await expect(
    page.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toBeVisible();

  const profileSwitcher = page
    .locator(".activity-bar")
    .getByRole("button", { name: "Workspace profile switcher" });
  await profileSwitcher.click();
  await page
    .locator(".header-profile-switcher-menu-item", {
      hasText: "Manage Profiles...",
    })
    .click();

  const profilesDialog = page.locator(".manage-profiles-dialog");
  await profilesDialog.locator(".manage-profiles-new-input").fill("Inspector");
  await profilesDialog
    .getByRole("button", { name: "New from Current State" })
    .click();
  await profilesDialog.locator(".manage-profiles-new-input").fill("Clean");
  await profilesDialog
    .getByRole("button", { name: "New Empty Profile" })
    .click();

  const inspectorProfile = profilesDialog.locator(
    '.manage-profiles-row[data-profile-name="Inspector"]',
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    inspectorProfile.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  const exportPath = await download.path();
  const fs = await import("fs/promises");
  const exportedJson = await fs.readFile(exportPath!, "utf-8");
  expect(JSON.parse(exportedJson).settingsSnapshot.listerControlLayout).toBe(
    "inspector",
  );

  await page.setInputFiles('input[type="file"]', {
    name: "inspector.tycho-profile.json",
    mimeType: "application/json",
    buffer: Buffer.from(exportedJson),
  });
  await expect(profilesDialog.locator(".manage-profiles-status")).toContainText(
    'Imported profile "Inspector (2)"',
  );

  await profilesDialog
    .locator('.manage-profiles-row[data-profile-name="Clean"]')
    .getByRole("button", { name: "Switch", exact: true })
    .click();
  await expect(page.locator(".lister-chrome-inspector")).toHaveCount(0);

  await profilesDialog
    .locator('.manage-profiles-row[data-profile-name="Inspector (2)"]')
    .getByRole("button", { name: "Switch", exact: true })
    .click();
  await expect(page.locator(".lister-chrome-inspector")).toBeVisible();
  await expect(page.locator(".lister-section-header-row")).toHaveCount(2);
  await expect(page.getByRole("searchbox", { name: "Filter file list" })).toHaveValue(
    "alpha",
  );
  await expect(page.locator('[data-file-path="/beta.txt"]')).toHaveCount(0);
  await expect(
    page.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toBeVisible();
});

test("expanded filter and columns survive reload", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await installMockTauri(page, "/workspace");
  await installExpandedListerSettings(page);
  await page.goto("/");

  const filter = page.getByRole("searchbox", { name: "Filter file list" });
  await filter.fill("alpha");
  await page.locator(".lister-columns-control summary").click();
  await page.getByRole("checkbox", { name: "Created" }).check();
  await expect(page.locator('[data-file-path="/beta.txt"]')).toHaveCount(0);
  await expect(
    page.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toBeVisible();

  await page.reload();

  await expect(filter).toHaveValue("alpha");
  await expect(page.locator('[data-file-path="/alpha.txt"]')).toBeVisible();
  await expect(page.locator('[data-file-path="/beta.txt"]')).toHaveCount(0);
  await expect(
    page.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toBeVisible();
});

test("clicking the expanded filter keeps focus in the filter input", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await installListerSettings(page, {
    listerControlLayout: "balanced",
    listerControlVisibility: "expanded",
  });
  await page.goto("/");

  const filter = page.getByRole("searchbox", { name: "Filter file list" });
  await filter.click();
  await expect(filter).toBeFocused();
  await filter.fill("alpha");
  await expect(filter).toHaveValue("alpha");
  await expect(
    page.getByRole("textbox", { name: "Edit current path" }),
  ).toHaveCount(0);
});

test("same-path tabs keep independent expanded filters and columns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await installMockTauri(page, "/workspace");
  await installExpandedListerSettings(page);
  await page.goto("/");

  const filter = page.getByRole("searchbox", { name: "Filter file list" });
  await filter.fill("alpha");
  await page.locator(".lister-columns-control summary").click();
  await page.getByRole("checkbox", { name: "Created" }).check();
  await expect(page.locator('[data-file-path="/beta.txt"]')).toHaveCount(0);

  await page.getByRole("button", { name: "New primary tab" }).click();
  const directoryTabs = page.locator(".file-list-tabs").getByRole("tab");
  await expect(directoryTabs).toHaveCount(2);
  await expect(filter).toHaveValue("");
  await expect(page.locator('[data-file-path="/beta.txt"]')).toBeVisible();
  await expect(
    page.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toHaveCount(0);

  await filter.fill("beta");
  await directoryTabs.first().click();
  await expect(filter).toHaveValue("alpha");
  await expect(page.locator('[data-file-path="/beta.txt"]')).toHaveCount(0);
  await expect(
    page.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toBeVisible();

  await directoryTabs.nth(1).click();
  await expect(filter).toHaveValue("beta");
  await expect(page.locator('[data-file-path="/alpha.txt"]')).toHaveCount(0);
  await expect(
    page.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toHaveCount(0);
});

test("cross-pane tab moves retain expanded filters and columns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await installMockTauri(page, "/workspace");
  await installExpandedListerSettings(page);
  await page.goto("/");

  const primary = page.locator('[data-pane="primary"]');
  const filter = primary.getByRole("searchbox", {
    name: "Filter file list",
  });
  await filter.fill("alpha");
  await primary.locator(".lister-columns-control summary").click();
  await primary.getByRole("checkbox", { name: "Created" }).check();
  await page.getByRole("button", { name: "New primary tab" }).click();
  await expect(primary.locator(".file-list-tab")).toHaveCount(2);

  await page.locator('[title="Split vertically"]').click();
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(secondary).toBeVisible();

  await primary.locator(".file-list-tab").first().click({ button: "right" });
  await page.getByText("Move to Secondary Pane").click();

  await expect(primary.locator(".file-list-tab")).toHaveCount(1);
  await expect(secondary.locator(".file-list-tab")).toHaveCount(2);
  await expect(
    secondary.getByRole("searchbox", { name: "Filter file list" }),
  ).toHaveValue("alpha");
  await expect(secondary.locator('[data-file-path="/beta.txt"]')).toHaveCount(0);
  await expect(
    secondary.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toBeVisible();
});

test("virtual Trash supports expanded filter and columns", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await installMockTauri(page, "tycho://trash");
  await installExpandedListerSettings(page);
  await page.goto("/");

  const filter = page.getByRole("searchbox", { name: "Filter file list" });
  await expect(page.getByText("Trash is virtual", { exact: false })).toBeVisible();
  await expect(page.locator('[data-file-path="tycho://trash-item/item-1"]')).toBeVisible();
  await filter.fill("draft");
  await page.locator(".lister-columns-control summary").click();
  await page.getByRole("checkbox", { name: "Created" }).check();
  await expect(
    page.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toBeVisible();
});

test("command palette changes the focused file lister view mode", async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");

  await expect(page.locator(".file-list-table")).toBeVisible();

  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await expect(palette).toBeVisible();
  await palette.locator(".command-palette-input").fill(">file lister icon");
  await palette.getByRole("option", { name: "File Lister: Icon View" }).click();

  await expect(palette).toBeHidden();
  await expect(page.locator(".icon-canvas-wrap")).toBeVisible();
  await expect(page.locator(".file-list-table")).toHaveCount(0);
});

test("command palette changes only the focused secondary file lister view mode", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(primary.locator(".file-list-table")).toBeVisible();
  await expect(secondary.locator(".file-list-table")).toBeVisible();

  await secondary.locator("[data-file-entry]").first().click();
  await page.keyboard.press("Control+Shift+P");

  const palette = page.locator(".command-palette");
  await palette.locator(".command-palette-input").fill(">file lister icon");
  await palette.getByRole("option", { name: "File Lister: Icon View" }).click();

  await expect(palette).toBeHidden();
  await expect(secondary.locator(".icon-canvas-wrap")).toBeVisible();
  await expect(secondary.locator(".file-list-table")).toHaveCount(0);
  await expect(primary.locator(".file-list-table")).toBeVisible();
  await expect(primary.locator(".icon-canvas-wrap")).toHaveCount(0);
});

test("shared sort controls change only their owning pane", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await installMockTauri(page, "/workspace");
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  const secondarySort = await revealPresentationControl(
    secondary,
    "Sort file list by",
  );

  await expect(secondarySort).toHaveText("Name");
  await expect(
    await revealPresentationControl(primary, "Sort file list by"),
  ).toHaveText("Name");

  await secondarySort.click();
  await page.getByRole("option", { name: "Modified" }).click();

  await expect(
    await revealPresentationControl(secondary, "Sort file list by"),
  ).toHaveText("Modified");
  await expect(
    await revealPresentationControl(primary, "Sort file list by"),
  ).toHaveText("Name");
  await expect(
    await revealPresentationControl(
      secondary,
      "Sort ascending; activate to sort descending",
    ),
  ).toBeVisible();

  await (
    await revealPresentationControl(
      secondary,
      "Sort ascending; activate to sort descending",
    )
  ).click();

  await expect(
    await revealPresentationControl(
      secondary,
      "Sort descending; activate to sort ascending",
    ),
  ).toBeVisible();
  await expect(
    await revealPresentationControl(
      primary,
      "Sort ascending; activate to sort descending",
    ),
  ).toBeVisible();
});

test("command palette sorts only the focused secondary file lister", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await installMockTauri(page, "/workspace");
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await secondary.locator("[data-file-entry]").first().click();

  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await palette.locator(".command-palette-input").fill(">file lister sort by size");
  await palette
    .getByRole("option", { name: "File Lister: Sort by Size" })
    .click();

  await expect(
    await revealPresentationControl(secondary, "Sort file list by"),
  ).toHaveText("Size");
  await expect(
    await revealPresentationControl(primary, "Sort file list by"),
  ).toHaveText("Name");

  await secondary.locator("[data-file-entry]").first().click();
  await page.keyboard.press("Control+Shift+P");
  await palette
    .locator(".command-palette-input")
    .fill(">file lister toggle sort direction");
  await palette
    .getByRole("option", { name: "File Lister: Toggle Sort Direction" })
    .click();

  await expect(
    await revealPresentationControl(
      secondary,
      "Sort descending; activate to sort ascending",
    ),
  ).toBeVisible();
  await expect(
    await revealPresentationControl(
      primary,
      "Sort ascending; activate to sort descending",
    ),
  ).toBeVisible();
});

test("shared organization controls change only their owning pane", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  const primaryMoreOptions = primary.getByRole("button", {
    name: "More presentation options",
  });
  const secondaryMoreOptions = secondary.getByRole("button", {
    name: "More presentation options",
  });

  await expect(
    primary.getByRole("button", { name: "Organize file list" }),
  ).toHaveCount(0);
  await expect(primaryMoreOptions).toHaveAttribute("aria-expanded", "false");
  await expect(primary.locator(".lister-section-header-row")).toHaveCount(2);
  await expect(secondary.locator(".lister-section-header-row")).toHaveCount(2);

  await primaryMoreOptions.click();
  await expect(primaryMoreOptions).toHaveAttribute("aria-expanded", "true");
  const primaryPresentationDialog = primary.getByRole("dialog", {
    name: "Presentation options",
  });
  await expect(primaryPresentationDialog).toBeVisible();
  await expect(
    primaryPresentationDialog.getByRole("button", {
      name: "List",
      exact: true,
    }),
  ).toBeFocused();
  const helpButton = primaryPresentationDialog.getByRole("button", {
    name: "Open Presentation Options help",
  });
  await helpButton.click();
  const manual = page.getByRole("dialog", { name: "User Manual" });
  await expect(
    manual.getByRole("heading", { name: "View Modes" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(primaryPresentationDialog).toBeVisible();
  await expect(helpButton).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(primaryMoreOptions).toBeFocused();
  await expect(primaryMoreOptions).toHaveAttribute("aria-expanded", "false");

  await secondaryMoreOptions.click();
  const secondaryOrganization = secondary.getByRole("button", {
    name: "Organize file list",
  });
  await expect(secondaryOrganization).toHaveText("Sections");
  await secondaryOrganization.click();
  await page.getByRole("option", { name: "Folders first" }).click();

  await expect(secondaryMoreOptions).toBeFocused();
  await expect(secondaryMoreOptions).toHaveAttribute("aria-expanded", "false");
  await expect(secondary.locator(".lister-section-header-row")).toHaveCount(0);
  await expect(primary.locator(".lister-section-header-row")).toHaveCount(2);

  await secondary.locator("[data-file-entry]").first().click();
  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await palette
    .locator(".command-palette-input")
    .fill(">file lister organize files first");
  await palette
    .getByRole("option", { name: "File Lister: Organize Files First" })
    .click();

  await secondaryMoreOptions.click();
  await expect(secondary.getByRole("button", { name: "Organize file list" })).toHaveText(
    "Files first",
  );
  await expect(primary.locator(".lister-section-header-row")).toHaveCount(2);
});

test("expanded filter controls remain pane-local", async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await installMockTauri(page, "/workspace");
  await installExpandedListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  const primaryFilter = primary.getByRole("searchbox", {
    name: "Filter file list",
  });
  const secondaryFilter = secondary.getByRole("searchbox", {
    name: "Filter file list",
  });

  await expect(primaryFilter).toBeVisible();
  await expect(secondaryFilter).toBeVisible();
  await primaryFilter.fill("alpha");

  await expect(primary.locator('[data-file-path="/alpha.txt"]')).toBeVisible();
  await expect(primary.locator('[data-file-path="/beta.txt"]')).toHaveCount(0);
  await expect(secondaryFilter).toHaveValue("");
  await expect(secondary.locator('[data-file-path="/beta.txt"]')).toBeVisible();
});

test("expanded column controls remain pane-local", async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await installMockTauri(page, "/workspace");
  await installExpandedListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await primary.locator(".lister-columns-control summary").click();
  await primary.getByRole("checkbox", { name: "Created" }).check();

  await expect(
    primary.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    secondary.locator(".file-list-table thead").getByText("Created", {
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(secondary.getByRole("checkbox", { name: "Created" })).toHaveCount(
    0,
  );
});

test("hidden-item shortcut follows the focused pane and clears selection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await installMockTauri(page, "/workspace");
  await installExpandedListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  const primaryToggle = primary.locator(".lister-hidden-items-toggle");
  const secondaryToggle = secondary.locator(".lister-hidden-items-toggle");

  await expect(primary.locator('[data-file-path="/.secret"]')).toHaveCount(0);
  await expect(secondary.locator('[data-file-path="/.secret"]')).toHaveCount(0);

  const selectedEntry = secondary.locator('[data-file-path="/alpha.txt"]');
  await selectedEntry.click();
  await expect(selectedEntry).toHaveClass(/selected/);
  await page.keyboard.press("Control+h");

  await expect(secondaryToggle).toHaveAttribute("aria-pressed", "true");
  await expect(secondary.locator('[data-file-path="/.secret"]')).toBeVisible();
  await expect(selectedEntry).not.toHaveClass(/selected/);
  await expect(secondary.locator("[data-lister-announcement]")).toHaveText(
    "Hidden items shown",
  );
  await expect(primaryToggle).toHaveAttribute("aria-pressed", "false");
  await expect(primary.locator('[data-file-path="/.secret"]')).toHaveCount(0);
});

test("command palette toggles hidden items in the focused pane", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await installMockTauri(page, "/workspace");
  await installExpandedListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await secondary.locator('[data-file-path="/alpha.txt"]').click();
  await page.keyboard.press("Control+Shift+P");

  const palette = page.locator(".command-palette");
  await palette.locator(".command-palette-input").fill(">toggle hidden items");
  await palette
    .getByRole("option", { name: "File Lister: Toggle Hidden Items" })
    .click();

  await expect(palette).toBeHidden();
  await expect(secondary.locator('[data-file-path="/.secret"]')).toBeVisible();
  await expect(primary.locator('[data-file-path="/.secret"]')).toHaveCount(0);
});

test("Clean keeps compact capsules while overflow owns advanced options", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await page.goto("/");

  const chrome = page.locator(".lister-chrome");
  await expect(chrome.locator(".lister-clean-capsule")).toHaveCount(2);
  await expect(chrome.locator(".viewmode-selector")).toHaveCount(0);
  await expect(chrome.locator(".lister-sort-controls")).toHaveCount(0);
  await expect(chrome.locator(".lister-organization-select")).toHaveCount(0);
  await expect(chrome.locator(".lister-filter-input")).toHaveCount(0);
  await expect(chrome.locator(".lister-columns-control")).toHaveCount(0);

  const viewCapsule = chrome.getByRole("button", {
    name: /Change file list view/,
  });
  await viewCapsule.click();
  const panel = chrome.getByRole("dialog", { name: "Presentation options" });
  await expect(
    panel.getByRole("button", { name: "Organize file list" }),
  ).toBeVisible();
  await expect(panel.getByRole("searchbox", { name: "Filter" })).toBeVisible();
  await expect(panel.getByText("Columns", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(viewCapsule).toBeFocused();
});

test("minimal visibility reduces direct chrome to a summary and overflow", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await installMinimalListerSettings(page);
  await page.goto("/");

  const chrome = page.locator(".lister-chrome");
  await expect(chrome.getByLabel("Current view List, sorted by Name ascending")).toBeVisible();
  await expect(chrome.locator(".viewmode-selector")).toHaveCount(0);
  await expect(chrome.locator(".lister-sort-controls")).toHaveCount(0);
  await expect(chrome.locator(".lister-organization-select")).toHaveCount(0);
  await expect(chrome.locator(".lister-filter-input")).toHaveCount(0);
  await expect(chrome.locator(".lister-columns-control")).toHaveCount(0);

  await chrome.getByRole("button", { name: "More presentation options" }).click();
  await expect(
    chrome.getByRole("button", { name: "Sort file list by" }),
  ).toBeVisible();
});

for (const scenario of [
  { density: "compact", visibility: "minimal" },
  { density: "comfortable", visibility: "standard" },
  { density: "spacious", visibility: "expanded" },
] as const) {
  test(`density ${scenario.density} and ${scenario.visibility} visibility remain independent`, async ({
    page,
  }) => {
    await installMockTauri(page, "/workspace");
    await installListerSettings(page, {
      density: scenario.density,
      listerControlVisibility: scenario.visibility,
    });
    await page.goto("/");

    const chrome = page.locator(".lister-chrome");
    await expect(page.locator("html")).toHaveAttribute(
      "data-density",
      scenario.density,
    );
    await expect(chrome).toHaveAttribute(
      "data-lister-control-visibility",
      scenario.visibility,
    );

    if (scenario.visibility === "minimal") {
      await expect(chrome.locator(".lister-presentation-summary")).toBeVisible();
      await expect(chrome.locator(".viewmode-selector")).toHaveCount(0);
      return;
    }

    await expect(chrome.locator(".lister-clean-capsule")).toHaveCount(2);
    if (scenario.visibility === "standard") {
      await expect(chrome.locator(".lister-filter-input")).toHaveCount(0);
      return;
    }

    await chrome.getByRole("button", { name: /Change file list view/ }).click();
    const panel = chrome.getByRole("dialog", { name: "Presentation options" });
    await expect(
      panel.getByRole("searchbox", { name: "Filter" }),
    ).toBeVisible();
    await expect(panel.locator(".lister-advanced-columns")).toBeVisible();
  });
}

test("Balanced layout keeps presentation controls inline and pane-local", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await installMockTauri(page, "/workspace");
  await installBalancedListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(primary.locator('.lister-chrome-balanced')).toBeVisible();
  await expect(secondary.locator('.lister-chrome-balanced')).toBeVisible();
  await expect(
    await revealPresentationControl(primary, "Organize file list"),
  ).toHaveText("Sections");
  await expect(
    primary.getByRole("button", { name: "More presentation options" }),
  ).toBeVisible();

  const secondaryOrganization = await revealPresentationControl(
    secondary,
    "Organize file list",
  );
  await secondaryOrganization.click();
  await page.getByRole("option", { name: "Mixed" }).click();

  await expect(
    await revealPresentationControl(secondary, "Organize file list"),
  ).toHaveText("Mixed");
  await expect(
    await revealPresentationControl(primary, "Organize file list"),
  ).toHaveText("Sections");
  await expect(secondary.locator(".lister-section-header-row")).toHaveCount(0);
  await expect(primary.locator(".lister-section-header-row")).toHaveCount(2);
});

test("Section Focus layout prioritizes organization without leaking panes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await installMockTauri(page, "/workspace");
  await installSectionFocusListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(primary.locator('.lister-chrome-section-focus')).toBeVisible();
  await expect(secondary.locator('.lister-chrome-section-focus')).toBeVisible();
  await expect(
    await revealPresentationControl(primary, "Organize file list"),
  ).toBeVisible();
  await expect(primary.locator('.lister-section-header-row')).toHaveCount(2);
  await expect(
    primary.locator(".lister-section-header-row.is-prominent"),
  ).toHaveCount(2);

  const secondarySortDirection = secondary
    .getByRole("button", {
      name: "Sorted by Name ascending; activate to reverse direction",
    })
    .first();
  await secondarySortDirection.click();
  await expect(
    secondary
      .getByRole("button", {
        name: "Sorted by Name descending; activate to reverse direction",
      })
      .first(),
  ).toBeVisible();
  await expect(
    primary
      .getByRole("button", {
        name: "Sorted by Name ascending; activate to reverse direction",
      })
      .first(),
  ).toBeVisible();

  const secondaryOrganization = await revealPresentationControl(
    secondary,
    "Organize file list",
  );
  await secondaryOrganization.click();
  await page.getByRole("option", { name: "Files first" }).click();

  await expect(
    await revealPresentationControl(secondary, "Organize file list"),
  ).toHaveText("Files first");
  await expect(
    await revealPresentationControl(primary, "Organize file list"),
  ).toHaveText("Sections");
  await expect(secondary.locator(".lister-section-header-row")).toHaveCount(0);
  await expect(primary.locator(".lister-section-header-row")).toHaveCount(2);
});

test("Inspector Minimal uses a slim rail with complete options reachable", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await installInspectorListerSettings(page, "minimal");
  await page.goto("/");

  const inspector = page.locator(".lister-chrome-inspector");
  const inspectorBox = await inspector.boundingBox();
  expect(inspectorBox).not.toBeNull();
  expect(inspectorBox!.width).toBeLessThanOrEqual(34);
  await expect(
    inspector.getByRole("button", { name: "View controls" }),
  ).toHaveCount(0);
  await expect(inspector.locator(".lister-inspector-label")).toHaveCount(0);
  const viewGroup = inspector.getByRole("group", { name: "View" });
  const organizeGroup = inspector.getByRole("group", { name: "Organize" });
  const utilityGroup = inspector.getByRole("group", { name: "Utility" });
  await expect(viewGroup).toBeVisible();
  await expect(
    inspector.getByRole("button", { name: "List view" }),
  ).toHaveAttribute("aria-pressed", "true");
  const gridView = inspector.getByRole("button", { name: "Grid view" });
  await gridView.hover();
  await expect(
    inspector.getByRole("tooltip", { name: "Grid view" }),
  ).toBeVisible();
  await gridView.click();
  await expect(
    gridView,
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    inspector.getByRole("button", { name: "List view" }),
  ).toHaveAttribute("aria-pressed", "false");

  await expect(organizeGroup).toBeVisible();
  await expect(utilityGroup).toBeVisible();
  const groupBorderColors = await Promise.all(
    [viewGroup, organizeGroup, utilityGroup].map((group) =>
      group.evaluate(
        (element) => getComputedStyle(element).borderInlineStartColor,
      ),
    ),
  );
  expect(new Set(groupBorderColors).size).toBe(3);
  await expect(
    inspector.getByRole("button", { name: "Sections" }),
  ).toHaveAttribute("aria-pressed", "true");
  await inspector.getByRole("button", { name: "Files first" }).click();
  await expect(
    inspector.getByRole("button", { name: "Files first" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".lister-section-header-row")).toHaveCount(0);
  await expect(
    inspector.getByRole("button", { name: "Show hidden items" }),
  ).toBeVisible();

  await inspector
    .getByRole("button", { name: "More presentation options" })
    .click();
  const panel = inspector.getByRole("dialog", {
    name: "Presentation options",
  });
  await expect(panel).toBeVisible();
  const [panelBox, updatedInspectorBox] = await Promise.all([
    panel.boundingBox(),
    inspector.boundingBox(),
  ]);
  expect(panelBox).not.toBeNull();
  expect(updatedInspectorBox).not.toBeNull();
  expect(panelBox!.x).toBeGreaterThanOrEqual(
    updatedInspectorBox!.x + updatedInspectorBox!.width - 1,
  );
  await expect(panel.getByRole("button", { name: "Sort file list by" })).toBeVisible();
  await expect(panel.getByRole("searchbox", { name: "Filter" })).toBeVisible();
  await expect(panel.locator(".lister-advanced-columns")).toBeVisible();
  await panel.getByRole("button", { name: "Sort file list by" }).click();
  await page.getByRole("option", { name: "Size" }).click();
  await expect(panel).toBeHidden();
});

test("Inspector Standard keeps View, Sort, and Organize directly visible", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await installInspectorListerSettings(page, "standard");
  await page.goto("/");

  const inspector = page.locator(".lister-chrome-inspector");
  await expect(inspector.locator(".lister-inspector-label")).toHaveText([
    "View",
    "Sort",
    "Organize",
  ]);
  await expect(inspector.getByRole("button", { name: "Organize file list" })).toBeVisible();
  await expect(inspector.locator(".lister-filter-input")).toHaveCount(0);
  await expect(inspector.locator(".lister-inspector-columns")).toHaveCount(0);
  await expect(
    inspector.getByRole("button", { name: "Show hidden items" }),
  ).toBeVisible();
  await expect(
    inspector.getByRole("button", { name: "More presentation options" }),
  ).toBeVisible();
});

test("Inspector Minimal icon rails stay pane-local", async ({ page }) => {
  await installMockTauri(page, "/workspace");
  await installInspectorListerSettings(page, "minimal");
  await page.goto("/");
  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  const primaryInspector = primary.locator(".lister-chrome-inspector");
  const secondaryInspector = secondary.locator(".lister-chrome-inspector");

  await secondaryInspector.getByRole("button", { name: "Grid view" }).click();
  await secondaryInspector.getByRole("button", { name: "Files first" }).click();

  await expect(
    secondaryInspector.getByRole("button", { name: "Grid view" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    secondaryInspector.getByRole("button", { name: "Files first" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    primaryInspector.getByRole("button", { name: "List view" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    primaryInspector.getByRole("button", { name: "Sections" }),
  ).toHaveAttribute("aria-pressed", "true");

  await secondaryInspector
    .getByRole("button", { name: "More presentation options" })
    .click();
  await expect(
    secondaryInspector.getByRole("dialog", { name: "Presentation options" }),
  ).toBeVisible();
  await expect(
    primaryInspector.getByRole("dialog", { name: "Presentation options" }),
  ).toHaveCount(0);
});

test("Inspector Expanded labels all controls without leaking panes", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await installInspectorListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(primary.locator(".lister-chrome-inspector")).toBeVisible();
  await expect(secondary.locator(".lister-chrome-inspector")).toBeVisible();
  await expect(primary.locator(".lister-inspector-label")).toHaveText([
    "View",
    "Sort",
    "Organize",
    "Filter",
    "Columns",
  ]);
  await expect(
    primary.getByRole("button", { name: "Show hidden items" }),
  ).toBeVisible();

  const secondaryHandle = secondary.getByRole("button", {
    name: "View controls",
  });
  if ((await secondaryHandle.getAttribute("aria-expanded")) === "false") {
    await secondaryHandle.click();
  }
  await expect(secondaryHandle).toHaveAttribute("aria-expanded", "true");
  const secondarySort = secondary.getByRole("button", {
    name: "Sort ascending; activate to sort descending",
  });
  await secondarySort.click();

  await expect(
    secondary.getByRole("button", {
      name: "Sort descending; activate to sort ascending",
    }),
  ).toBeVisible();
  const primaryHandle = primary.getByRole("button", {
    name: "View controls",
  });
  if ((await primaryHandle.getAttribute("aria-expanded")) === "false") {
    await primaryHandle.click();
  }
  await expect(primaryHandle).toHaveAttribute("aria-expanded", "true");
  await expect(primary.locator(".lister-filter-input")).toBeVisible();
  await expect(primary.locator(".lister-inspector-columns")).toBeVisible();
  await expect(
    primary.getByRole("button", {
      name: "Sort ascending; activate to sort descending",
    }),
  ).toBeVisible();
});

test("Inspector rail occupies its reserved edge without a blank gutter", async ({
  page,
}) => {
  await installMockTauri(page, "/workspace");
  await installInspectorListerSettings(page);
  await page.goto("/");

  const container = page.locator(".file-list-container");
  const inspector = container.locator(".lister-chrome-rail");
  const tabs = container.locator(".file-list-tabs");
  const [containerBox, inspectorBox, tabsBox] = await Promise.all([
    container.boundingBox(),
    inspector.boundingBox(),
    tabs.boundingBox(),
  ]);

  expect(containerBox).not.toBeNull();
  expect(inspectorBox).not.toBeNull();
  expect(tabsBox).not.toBeNull();
  expect(inspectorBox!.x).toBeCloseTo(containerBox!.x, 0);
  expect(tabsBox!.x).toBeCloseTo(inspectorBox!.x + inspectorBox!.width, 0);
});

test("Inspector compact rail keeps presentation controls reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 900 });
  await installMockTauri(page, "/workspace");
  await installInspectorListerSettings(page);
  await page.goto("/");

  const inspector = page.locator(".lister-chrome-inspector");
  const handle = inspector.getByRole("button", {
    name: "View controls",
  });

  await expect(handle).toBeVisible();
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  await expect(inspector.locator(".lister-hidden-items-toggle")).toBeVisible();
  await expect(
    inspector.getByRole("button", { name: "Sort file list by" }),
  ).toBeHidden();

  await handle.click();
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  await expect(
    inspector.getByRole("button", { name: "Sort file list by" }),
  ).toBeVisible();
  await expect(inspector.getByText("Organize", { exact: true })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  await expect(handle).toBeFocused();
});

test("narrow split Inspector rails stay pane-local", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await installMockTauri(page, "/workspace");
  await installInspectorListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  const primaryHandle = primary.getByRole("button", {
    name: "View controls",
  });
  const secondaryHandle = secondary.getByRole("button", {
    name: "View controls",
  });

  await expect(primaryHandle).toHaveAttribute("aria-expanded", "false");
  await expect(secondaryHandle).toHaveAttribute("aria-expanded", "false");

  await secondaryHandle.click();
  await expect(secondaryHandle).toHaveAttribute("aria-expanded", "true");
  await expect(primaryHandle).toHaveAttribute("aria-expanded", "false");
  await expect(
    secondary.getByRole("button", { name: "Sort file list by" }),
  ).toBeVisible();
  await expect(
    primary.getByRole("button", { name: "Sort file list by" }),
  ).toBeHidden();
});

test("narrow Section Focus moves presentation controls into overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 900 });
  await installMockTauri(page, "/workspace");
  await installSectionFocusListerSettings(page);
  await page.goto("/");

  const chrome = page.locator(".lister-chrome-section-focus");
  const moreOptions = chrome.getByRole("button", {
    name: "More presentation options",
  });

  await expect(
    chrome.getByRole("button", { name: "Organize file list" }),
  ).toBeHidden();
  await expect(
    chrome.getByRole("button", { name: "Sort file list by" }),
  ).toBeHidden();

  await moreOptions.click();
  const panel = chrome.getByRole("dialog", { name: "Presentation options" });
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Icon" }).click();
  await expect(page.locator(".icon-canvas-wrap")).toBeVisible();

  await moreOptions.click();
  await panel.getByRole("button", { name: "Organize file list" }).click();
  await page.getByRole("option", { name: "Files first" }).click();
  await expect(page.locator(".lister-section-header-row")).toHaveCount(0);

  await moreOptions.click();
  await panel.getByRole("button", { name: "Sort file list by" }).click();
  await page.getByRole("option", { name: "Modified" }).click();
  await expect(moreOptions).toBeFocused();
  await moreOptions.click();
  await expect(panel.getByRole("button", { name: "Sort file list by" })).toHaveText(
    "Modified",
  );
});

test("narrow split Section Focus overflow stays pane-local", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await installMockTauri(page, "/workspace");
  await installSectionFocusListerSettings(page);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  const primaryChrome = primary.locator(".lister-chrome-section-focus");
  const secondaryChrome = secondary.locator(".lister-chrome-section-focus");
  const secondaryOverflow = secondaryChrome.getByRole("button", {
    name: "More presentation options",
  });

  await expect(
    primaryChrome.getByRole("button", { name: "Organize file list" }),
  ).toBeHidden();
  await expect(
    secondaryChrome.getByRole("button", { name: "Organize file list" }),
  ).toBeHidden();

  await secondaryOverflow.click();
  await expect(
    secondaryChrome.getByRole("dialog", { name: "Presentation options" }),
  ).toBeVisible();
  await expect(
    primaryChrome.getByRole("dialog", { name: "Presentation options" }),
  ).toHaveCount(0);

  await secondaryChrome.getByRole("button", { name: "Icon" }).click();
  await expect(secondary.locator(".icon-canvas-wrap")).toBeVisible();
  await expect(secondary.locator(".file-list-table")).toHaveCount(0);
  await expect(primary.locator(".file-list-table")).toBeVisible();
});

for (const layout of [
  { label: "Clean", value: "clean" },
  { label: "Balanced", value: "balanced" },
  { label: "Section Focus", value: "section-focus" },
  { label: "Inspector", value: "inspector" },
]) {
  test(`selected ${layout.label} layout visual capture`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await installMockTauri(page, "/workspace");
    await installListerSettings(page, {
      listerControlLayout: layout.value,
      listerControlVisibility: "expanded",
    });
    await page.goto("/");

    const lister = page.locator(".file-list-container");
    await expect(lister).toBeVisible();
    // With the bottom panel collapsed by default, toasts overlap the lister.
    await page.addStyleTag({ content: ".toast-container { display: none; }" });
    await expect(lister).toHaveScreenshot(`selected-${layout.value}-layout.png`, {
      animations: "disabled",
      maxDiffPixels: 3,
    });
  });
}