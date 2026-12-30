import { expect, test, type Locator, type Page } from "@playwright/test";
import { openSettings } from "./helpers/settings";

/**
 * ADR-016: the Explorer sidebar renders whatever section catalog the platform
 * publishes. These tests pin the Windows catalog specifically — labels that
 * differ from Linux ("This PC", "Quick Access", "Recycle Bin"), the sections
 * that disappear when a machine has nothing to put in them, drive capacity,
 * and the pin affordance that fills Quick Access.
 *
 * The catalog is mocked rather than read from the host so the suite behaves
 * identically on the Linux CI runner and on a developer's Windows box.
 */
type MockOptions = {
  /**
   * Platform-published libraries. Empty by default so the section stays hidden
   * (`hideWhenEmpty`), which is what most of these tests assert against.
   */
  libraries?: Array<{ id: string; label: string; path: string }>;
  deepReveal?: boolean;
  tabFollowing?: boolean;
};

async function installWindowsMockTauri(
  page: Page,
  options: MockOptions = {},
) {
  await page.addInitScript((opts: MockOptions) => {
    localStorage.removeItem("tycho:settings");
    const platformLibraries = opts.libraries ?? [];
    const followingChildren: Record<string, { name: string; path: string }> = {
      "C:\\": { name: "Users", path: "C:\\Users" },
      "C:\\Users": { name: "tycho", path: "C:\\Users\\tycho" },
      "C:\\Users\\tycho": { name: "Downloads", path: "C:\\Users\\tycho\\Downloads" },
      "C:\\Users\\tycho\\Downloads": { name: "projects", path: "C:\\Users\\tycho\\Downloads\\projects" },
      "C:\\Users\\tycho\\Downloads\\projects": { name: "nested", path: "C:\\Users\\tycho\\Downloads\\projects\\nested" },
      "C:\\Users\\tycho\\Documents": { name: "projects", path: "C:\\Users\\tycho\\Documents\\projects" },
    };
    if (opts.tabFollowing && !sessionStorage.getItem("tycho:test-following-seeded")) {
      localStorage.setItem("tycho:workspace-state", JSON.stringify({
        version: 7,
        tabs: [{ id: "initial", path: "C:\\Users\\tycho\\Downloads", explorerSourceId: null }],
        activeTabId: "initial",
        selectedPath: "C:\\Users\\tycho\\Downloads",
        favorites: [{
          path: "C:\\Users\\tycho\\Downloads",
          label: "Downloads",
          hotkey: "ctrl+alt+d",
        }],
      }));
      sessionStorage.setItem("tycho:test-following-seeded", "true");
    }
    (window as any).__tychoTreeFetches = [];
    (window as any).__tychoScrolledTreeIds = [];
    Element.prototype.scrollIntoView = function () {
      const treeId = this.getAttribute("data-tree-id");
      if (treeId) (window as any).__tychoScrolledTreeIds.push(treeId);
    };
    const item = (overrides: Record<string, unknown>) => ({
      uri: null,
      icon: "folder",
      kind: "place",
      removable: false,
      readOnly: false,
      totalBytes: null,
      freeBytes: null,
      target: null,
      ...overrides,
    });

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "get_sidebar_locations") {
        return {
          platform: "windows",
          sections: [
            {
              id: "places",
              label: "Places",
              source: "platform",
              hideWhenEmpty: false,
              items: [
                item({
                  id: "place:home",
                  label: "Home",
                  path: "C:\\Users\\tycho",
                  icon: "home",
                }),
                item({
                  id: "place:documents",
                  label: "Documents",
                  path: "C:\\Users\\tycho\\Documents",
                  icon: "description",
                }),
                ...(opts.tabFollowing ? [item({
                  id: "place:downloads",
                  label: "Downloads",
                  path: "C:\\Users\\tycho\\Downloads",
                })] : []),
              ],
            },
            {
              id: "favorites",
              label: "Quick Access",
              source: "workspace",
              hideWhenEmpty: false,
              items: [],
            },
            {
              id: "this-pc",
              label: "This PC",
              source: "platform",
              hideWhenEmpty: false,
              items: [
                item({
                  id: "device:C",
                  label: "Windows (C:)",
                  path: "C:\\",
                  icon: "hard_drive",
                  kind: "device",
                  totalBytes: 500_000_000_000,
                  freeBytes: 20_000_000_000,
                }),
                item({
                  id: "device:E",
                  label: "Backup (E:)",
                  path: "E:\\",
                  icon: "usb",
                  kind: "device",
                  removable: true,
                  totalBytes: 64_000_000_000,
                  freeBytes: 40_000_000_000,
                }),
              ],
            },
            {
              id: "network",
              label: "Network",
              source: "platform",
              hideWhenEmpty: false,
              items: [
                item({
                  id: "network:Z",
                  label: "share (Z:)",
                  path: "Z:\\",
                  icon: "lan",
                  kind: "network",
                  removable: true,
                  target: "\\\\fileserver\\share",
                }),
              ],
            },
            {
              id: "cloud",
              label: "Cloud Storage",
              source: "platform",
              hideWhenEmpty: true,
              items: [],
            },
            {
              id: "libraries",
              label: "Libraries",
              source: "platform",
              hideWhenEmpty: true,
              items: platformLibraries.map((library) =>
                item({
                  id: library.id,
                  label: library.label,
                  path: library.path,
                  icon: "library_books",
                  kind: "library",
                }),
              ),
            },
            {
              id: "wsl",
              label: "Linux",
              source: "platform",
              hideWhenEmpty: true,
              items: [
                item({
                  id: "wsl:Ubuntu",
                  label: "Ubuntu",
                  path: "\\\\wsl.localhost\\Ubuntu",
                  icon: "terminal",
                  kind: "wsl",
                }),
              ],
            },
            {
              id: "recent",
              label: "Recent",
              source: "workspace",
              hideWhenEmpty: false,
              items: [],
            },
            {
              id: "trash",
              label: "Recycle Bin",
              source: "workspace",
              hideWhenEmpty: false,
              items: [],
            },
          ],
          warning: null,
        };
      }
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "C:\\";
        if (opts.tabFollowing) {
          await new Promise((resolve) => setTimeout(resolve, 30));
          const child = followingChildren[rootPath.replace(/\\+$/, "")] ?? followingChildren[rootPath];
          return {
            name: rootPath.split("\\").pop(),
            path: rootPath,
            isDirectory: true,
            children: [
              ...(child ? [{ ...child, isDirectory: true, children: [] }] : []),
              ...(rootPath.replace(/\\+$/, "") === "C:\\Users\\tycho" && platformLibraries.length
                ? [{ name: "Documents", path: "C:\\Users\\tycho\\Documents", isDirectory: true, children: [] }]
                : []),
            ],
          };
        }
        if (opts.deepReveal) {
          (window as any).__tychoTreeFetches.push(rootPath);
          await new Promise((resolve) => setTimeout(resolve, 50));
          const childByPath: Record<string, { name: string; path: string }> = {
            "C:\\": { name: "Users", path: "C:\\Users" },
            "C:\\Users": {
              name: "Richard.R.Nunez",
              path: "C:\\Users\\Richard.R.Nunez",
            },
          };
          const child = childByPath[rootPath];
          return {
            name: rootPath.split("\\").filter(Boolean).pop() ?? rootPath,
            path: rootPath,
            isDirectory: true,
            children: child
              ? [{ ...child, isDirectory: true, children: [] }]
              : [],
          };
        }
        return {
          name: "root",
          path: rootPath,
          isDirectory: true,
          children: [],
        };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "C:\\";
        if (opts.tabFollowing) {
          const child = followingChildren[path.replace(/\\+$/, "")] ?? followingChildren[path];
          return { path, entries: child ? [{ ...child, isDirectory: true, size: 0, modified: 1 }] : [] };
        }
        if (opts.deepReveal) {
          const childByPath: Record<string, { name: string; path: string }> = {
            "C:\\": { name: "Users", path: "C:\\Users" },
            "C:\\Users": {
              name: "Richard.R.Nunez",
              path: "C:\\Users\\Richard.R.Nunez",
            },
          };
          const child = childByPath[path];
          return {
            path,
            entries: child
              ? [{ ...child, isDirectory: true, size: 0, modified: 1 }]
              : [],
          };
        }
        return { path, entries: [] };
      }
      if (cmd === "list_paths") {
        // Mirrors the Rust command: an explicit set of paths rendered as if it
        // were the contents of one directory.
        const paths: string[] = args?.paths ?? [];
        return {
          path: "",
          entries: paths.map((path) => ({
            name: path.split(/[\\/]/).filter(Boolean).pop() ?? path,
            path,
            isDirectory: true,
            size: 0,
            modified: 1,
          })),
        };
      }
      if (cmd === "list_trash") {
        return { path: "tycho://trash", entries: [] };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  }, options);
}

async function expandSection(page: Page, sectionId: string) {
  const section = page.locator(`[data-tree-id="section:${sectionId}"]`);
  if ((await section.getAttribute("aria-expanded")) !== "true") {
    await section.locator(".file-tree-trigger").click();
  }
}

test.describe("Windows explorer sidebar", () => {
  test("customizes and persists Explorer section visibility and order", async ({
    page,
  }) => {
    await installWindowsMockTauri(page);
    await page.goto("/");
    await openSettings(page);

    const dialog = page.getByRole("dialog", { name: "Settings" });
    await dialog.getByRole("button", { name: "Explorer", exact: true }).click();
    const rows = dialog.locator("[data-explorer-section-row]");
    await expect(rows).toHaveCount(9);
    await expect(rows.first()).toContainText("Places");
    await expect(rows.last()).toContainText("Recycle Bin");

    const recentRow = rows.filter({ hasText: "Recent" });
    await recentRow.getByRole("checkbox").uncheck();
    await expect(page.locator('[data-tree-id="section:recent"]')).toHaveCount(0);

    await dialog.getByRole("button", { name: "Move This PC up" }).click();
    await expect(rows.nth(1)).toContainText("This PC");
    await expect(page.locator('[data-tree-id="section:this-pc"]')).toBeVisible();

    const recycleHandle = dialog.getByRole("button", {
      name: "Drag Recycle Bin to reorder",
    });
    const placesRow = rows.filter({ hasText: "Places" });
    const handleBox = await recycleHandle.boundingBox();
    const targetBox = await placesRow.boundingBox();
    expect(handleBox).not.toBeNull();
    expect(targetBox).not.toBeNull();
    await page.mouse.move(
      handleBox!.x + handleBox!.width / 2,
      handleBox!.y + handleBox!.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      handleBox!.x + handleBox!.width / 2,
      handleBox!.y + handleBox!.height / 2 - 8,
    );
    await page.mouse.move(
      targetBox!.x + targetBox!.width / 2,
      targetBox!.y + 2,
      { steps: 4 },
    );
    await page.mouse.up();

    await expect(rows.first()).toContainText("Recycle Bin");
    await expect(
      page.locator('.file-tree [data-tree-id^="section:"]').first(),
    ).toHaveAttribute("data-tree-id", "section:trash");

    await dialog.getByRole("button", { name: "Close settings" }).click();
    await page.reload();
    await expect(page.locator('[data-tree-id="section:recent"]')).toHaveCount(0);
    await expect(
      page.locator('.file-tree [data-tree-id^="section:"]').first(),
    ).toHaveAttribute("data-tree-id", "section:trash");

    await openSettings(page);
    await dialog.getByRole("button", { name: "Explorer", exact: true }).click();
    await dialog.getByRole("button", { name: "Reset to Defaults" }).click();
    await expect(page.locator('[data-tree-id="section:recent"]')).toBeVisible();
    await expect(
      page.locator('.file-tree [data-tree-id^="section:"]').first(),
    ).toHaveAttribute("data-tree-id", "section:places");
  });

  test("toggles a listed directory in Quick Access from its context menu", async ({
    page,
  }) => {
    await installWindowsMockTauri(page, { deepReveal: true });
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.locator('[data-tree-id="location:this-pc:device:C"]').click();
    const users = page.locator('[data-file-entry]', { hasText: "Users" });
    await users.click({ button: "right" });
    await page
      .getByRole("menuitem", { name: "Add to Quick Access", exact: true })
      .click();

    const pinnedUsers = page.locator(
      '[data-tree-id^="location:favorites:"]',
      { hasText: "Users" },
    );
    await expect(pinnedUsers).toBeVisible();

    await users.click({ button: "right" });
    await page
      .getByRole("menuitem", { name: "Remove from Quick Access", exact: true })
      .click();
    await expect(pinnedUsers).toHaveCount(0);
  });

  test("loads each missing ancestor before scrolling the deep selected directory", async ({
    page,
  }) => {
    await installWindowsMockTauri(page, { deepReveal: true });
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    const drive = page.locator('[data-tree-id="location:this-pc:device:C"]');
    await drive.click();
    await page.locator('[data-file-entry]', { hasText: "Users" }).dblclick();
    await page
      .locator('[data-file-entry]', { hasText: "Richard.R.Nunez" })
      .dblclick();

    const targetPath = "C:\\Users\\Richard.R.Nunez";
    await expect
      .poll(() =>
        page.locator('.file-tree [data-selected="true"]').evaluateAll(
          (rows) => rows.map((row) => row.getAttribute("data-tree-id")),
        ),
      )
      .toEqual([expect.stringContaining(targetPath)]);
    await expect
      .poll(() =>
        page.evaluate(() => (window as any).__tychoScrolledTreeIds),
      )
      .toContainEqual(expect.stringContaining(targetPath));
    await expect
      .poll(() => page.evaluate(() => (window as any).__tychoTreeFetches))
      .toEqual(expect.arrayContaining(["C:\\", "C:\\Users"]));
  });

  const downloadsPath = "C:\\Users\\tycho\\Downloads";
  const projectsPath = `${downloadsPath}\\projects`;
  const routes = [
    "plus", "shortcut", "tab-actions", "tab-strip-menu",
    "ctrl-click", "middle-click", "folder-menu", "explorer-menu",
    "favorite-shortcut", "favorite-menu", "quick-open", "reopen",
  ] as const;

  /** Clicks a crumb, or picks it from the `…` menu when a narrow pane has collapsed it. */
  async function navigateByCrumb(page: Page, filePane: Locator, path: string) {
    const crumb = filePane.getByRole("button", { name: `Navigate to ${path}`, exact: true });
    const ellipsis = filePane.getByRole("button", { name: "Show parent folders" });
    await expect(crumb.or(ellipsis).first()).toBeVisible();
    if (await crumb.isVisible()) {
      await crumb.click();
      return;
    }
    await ellipsis.click();
    await page.getByRole("menu", { name: "Parent folders" }).locator(`[title="${path.replace(/\\/g, "\\\\")}"]`).click();
  }

  async function expectFollowing(page: Page, path: string, source = "places") {
    const suffix = path === downloadsPath && source === "places" ? "place:downloads" : path;
    await expect.poll(() =>
      page.locator('.file-tree [data-selected="true"]').evaluateAll(
        (rows) => rows.map((row) => row.getAttribute("data-tree-id")),
      ),
    ).toEqual([expect.stringMatching(
      new RegExp(`^location:${source}:.*${suffix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
    )]);
  }

  const openingCases = (["primary", "secondary"] as const).flatMap((pane) =>
    routes
      // Secondary Ctrl+click toggles selection; it is not a tab-opening route.
      .filter((route) => pane !== "secondary" || route !== "ctrl-click")
      .map((route) => ({ pane, route })),
  );
  for (const { pane, orientation } of [
    { pane: "primary", orientation: "single" },
    { pane: "secondary", orientation: "vertically" },
    { pane: "secondary", orientation: "horizontally" },
  ] as const) {
    for (const route of ["plus", "middle-click"] as const) {
      test(`navigates Libraries breadcrumbs after ${route} in ${pane} (${orientation})`, async ({ page }) => {
        const documents = "C:\\Users\\tycho\\Documents";
        await installWindowsMockTauri(page, {
          tabFollowing: true,
          libraries: [{ id: "library:Documents", label: "Documents", path: documents }],
        });
        await page.goto("/");
        if (pane === "secondary") {
          await page.getByRole("button", { name: `Split ${orientation}`, exact: true }).click();
          await page.locator('[data-pane="secondary"]').click({ position: { x: 200, y: 200 } });
        }
        await expandSection(page, "libraries");
        await page.locator('[data-tree-id="location:libraries:library:Documents"]').click();
        const filePane = page.locator(`[data-pane="${pane}"]`);
        const row = filePane.locator("[data-file-entry]", { hasText: "projects" });
        await expect(row).toBeVisible();
        await expect(page.locator('.file-tree [data-selected="true"]')).toHaveAttribute(
          "data-tree-id", "location:libraries:library:Documents",
        );
        if (route === "plus") {
          await page.getByRole("button", { name: `New ${pane} tab`, exact: true }).click();
        } else {
          await row.click({ button: "middle" });
          await navigateByCrumb(page, filePane, `${documents}\\`);
        }
        await navigateByCrumb(page, filePane, "C:\\Users\\");
        await expect(filePane.locator(".file-list-breadcrumb-segment.is-current")).toHaveAttribute(
          "title", "C:\\Users\\",
        );
        await expect(filePane.locator("[data-file-entry]", { hasText: "tycho" })).toBeVisible();
        await expectFollowing(page, "C:\\Users", "this-pc");
        await filePane.getByRole("button", { name: "Back", exact: true }).click();
        await expectFollowing(page, documents, "this-pc");
        await filePane.locator(".file-list-tab").first().click();
        await expect(filePane.locator(".file-list-breadcrumb-segment.is-current")).toHaveAttribute(
          "title", `${documents}\\`,
        );
        await expect(page.locator('.file-tree [data-selected="true"]')).toHaveAttribute(
          "data-tree-id", "location:libraries:library:Documents",
        );
        if (pane === "primary") {
          await filePane.locator(".file-list-tab").last().click();
          await expectFollowing(page, documents, "this-pc");
          await navigateByCrumb(page, filePane, "C:\\Users\\");
          await page.reload();
          await expectFollowing(page, "C:\\Users", "this-pc");
        }
      });
    }
  }
  for (const { pane, route } of openingCases) {
    test(`follows ${route} tab creation and navigation in ${pane}`, async ({ page }) => {
      await installWindowsMockTauri(page, { tabFollowing: true });
      await page.goto("/");
      if (pane === "secondary") {
        await page.getByRole("button", {
          name: route === "shortcut" ? "Split horizontally" : "Split vertically", exact: true,
        }).click();
        await page.locator('[data-pane="secondary"]').click({ position: { x: 200, y: 200 } });
      }
      await page.locator('[data-tree-id="location:places:place:downloads"]').click();
      const filePane = page.locator(`[data-pane="${pane}"]`);
      const row = filePane.locator("[data-file-entry]", { hasText: "projects" });
      await expect(row).toBeVisible();
      const tabCount = await filePane.locator(".file-list-tab").count();
      let opensFolder = false;
      if (route === "plus") {
        await page.getByRole("button", { name: `New ${pane} tab`, exact: true }).click();
      } else if (route === "shortcut") {
        await row.click();
        await page.keyboard.press("Control+t");
      } else if (route === "tab-actions" || route === "tab-strip-menu") {
        const label = pane === "primary" ? "Primary" : "Secondary";
        if (route === "tab-actions") {
          await filePane.getByRole("button", { name: `${label} tab actions` }).click();
        } else {
          await page.getByRole("button", { name: `New ${pane} tab`, exact: true }).click({ button: "right" });
        }
        await page.getByRole("menuitem", { name: "New Tab", exact: true }).click();
      } else if (route === "ctrl-click" || route === "middle-click") {
        await row.click(route === "ctrl-click" ? { modifiers: ["Control"] } : { button: "middle" });
        opensFolder = true;
      } else if (route === "folder-menu") {
        await row.dispatchEvent("contextmenu", { bubbles: true, clientX: 500, clientY: 250 });
        await page.getByRole("menuitem", { name: "Open in New Tab", exact: true }).click();
        opensFolder = true;
      } else if (route === "explorer-menu" || route === "favorite-menu") {
        const node = route === "explorer-menu"
          ? page.locator('[data-tree-id="location:places:place:downloads"]')
          : page.locator('[data-tree-id^="location:favorites:"]').filter({ hasText: "Downloads" }).first();
        await node.click({ button: "right" });
        await page.getByRole("menuitem", { name: "Open in New Tab", exact: true }).click();
      } else if (route === "favorite-shortcut") {
        await row.click();
        await page.keyboard.press("Control+Alt+d");
      } else if (route === "reopen") {
        await page.getByRole("button", { name: `New ${pane} tab`, exact: true }).click();
        await row.dblclick();
        await filePane.locator(".file-list-tab.is-active .file-list-tab-close").click();
        await row.click();
        await page.keyboard.press("Control+Shift+t");
        opensFolder = true;
      } else {
        await row.click();
        await page.keyboard.press("Control+p");
        const input = page.locator(".command-palette-input");
        await input.fill(projectsPath);
        await expect(page.getByRole("option", { name: /Path Open typed path/ })).toBeVisible();
        await input.press("Control+Enter");
        opensFolder = true;
      }
      await expect(filePane.locator(".file-list-tab")).toHaveCount(tabCount + 1);
      const source = route === "favorite-shortcut" || route === "favorite-menu" ? "favorites" : "places";
      await expectFollowing(page, opensFolder ? projectsPath : downloadsPath, source);
      if (!opensFolder) await row.dblclick();
      await expectFollowing(page, projectsPath, source);
      await filePane.locator("[data-file-entry]", { hasText: "nested" }).dblclick();
      await expectFollowing(page, `${projectsPath}\\nested`, source);
      await filePane.locator(".file-list-tab").first().click();
      await expectFollowing(page, downloadsPath);
    });
  }

  for (const pane of ["primary", "secondary"] as const) {
    for (const mode of ["add", "replace"] as const) {
      test(`follows restored group sources with ${mode} in ${pane}`, async ({ page }) => {
        await installWindowsMockTauri(page, { tabFollowing: true });
        await page.goto("/");
        await page.locator('[data-tree-id^="location:favorites:"]').filter({ hasText: "Downloads" }).first().click();
        await page.locator('[data-pane="primary"] [data-file-entry]', { hasText: "projects" }).dblclick();
        await page.getByRole("button", { name: "Primary tab actions" }).click();
        await page.getByRole("menuitem", { name: "Save Tab Group...", exact: true }).click();
        const save = page.getByRole("dialog", { name: "Save Tab Group", exact: true });
        await save.getByLabel("Group name").fill("Following");
        await save.getByRole("button", { name: "Save group", exact: true }).click();
        await page.locator('[data-tree-id="location:places:place:downloads"]').click();
        await page.getByRole("button", { name: "Primary tab actions" }).click();
        await page.getByRole("menuitem", { name: "Open Saved Tab Group..." }).click();
        const open = page.getByRole("dialog", { name: "Open Saved Tab Group", exact: true });
        await open.getByLabel("Target pane").selectOption(pane);
        await open.getByLabel("Open mode").selectOption(mode);
        await open.getByRole("button", { name: "Open group", exact: true }).click();
        await expectFollowing(page, projectsPath, "favorites");
        await page.locator(`[data-pane="${pane}"] [data-file-entry]`, { hasText: "nested" }).dblclick();
        await expectFollowing(page, `${projectsPath}\\nested`, "favorites");
        await page.reload();
        await expectFollowing(page, `${projectsPath}\\nested`, "favorites");
      });
    }

    test(`follows other-pane quick-open and later navigation from ${pane}`, async ({ page }) => {
      await installWindowsMockTauri(page, { tabFollowing: true });
      await page.goto("/");
      await page.locator('[data-tree-id="location:places:place:downloads"]').click();
      await page.getByRole("button", { name: "Split horizontally", exact: true }).click();
      await page.locator(`[data-pane="${pane}"] [data-file-entry]`, { hasText: "projects" }).click();
      await page.keyboard.press("Control+p");
      await page.locator(".command-palette-input").fill(projectsPath);
      await expect(page.getByRole("option", { name: /Path Open typed path/ })).toBeVisible();
      await page.locator(".command-palette-input").press("Control+Alt+Enter");
      const target = pane === "primary" ? "secondary" : "primary";
      await expectFollowing(page, projectsPath);
      await page.locator(`[data-pane="${target}"] [data-file-entry]`, { hasText: "nested" }).dblclick();
      await expectFollowing(page, `${projectsPath}\\nested`);
    });
  }

  test("preserves no-source tabs instead of choosing a duplicate branch", async ({ page }) => {
    await installWindowsMockTauri(page, { tabFollowing: true });
    await page.goto("/");
    // The seeded tab intentionally has no source, despite matching Places and Quick Access.
    await page.getByRole("button", { name: "New primary tab", exact: true }).click();
    await page.locator('[data-pane="primary"] [data-file-entry]', { hasText: "projects" }).dblclick();
    await page.locator('[data-pane="primary"] [data-file-entry]', { hasText: "nested" }).dblclick();
    await expect(page.locator('.file-tree [data-selected="true"]')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.file-tree [data-selected="true"]')).toHaveCount(0);
  });

  for (const mode of ["keep-following", "respect-collapse"] as const) {
    test(`new tabs retain ${mode} and disabled tree scrolling`, async ({ page }) => {
      await installWindowsMockTauri(page, { tabFollowing: true });
      await page.goto("/");
      await page.locator('[data-tree-id="location:places:place:downloads"]').click();
      await openSettings(page);
      const settings = page.getByRole("dialog", { name: "Settings", exact: true });
      await settings.getByRole("button", { name: "General", exact: true }).click();
      await settings.locator(`input[name="explorer-tree-follow-mode"][value="${mode}"]`).check();
      await settings.getByRole("checkbox", { name: "Scroll highlighted directory into the visible tree area" }).uncheck();
      await settings.getByRole("button", { name: "Close settings" }).click();
      const section = page.locator('[data-tree-id="section:places"]');
      await section.locator(".file-tree-trigger").click();
      await page.evaluate(() => { (window as any).__tychoScrolledTreeIds = []; });
      await page.getByRole("button", { name: "New primary tab", exact: true }).click();
      await page.locator('[data-pane="primary"] [data-file-entry]', { hasText: "projects" }).dblclick();
      if (mode === "respect-collapse") {
        await expect(section).toHaveAttribute("aria-expanded", "false");
        await section.locator(".file-tree-trigger").click();
      }
      await expectFollowing(page, projectsPath);
      await expect.poll(() => page.evaluate(() => (window as any).__tychoScrolledTreeIds)).toEqual([]);
    });
  }

  test("follows pane focus, split creation, transferred tabs and pane promotion", async ({ page }) => {
    await installWindowsMockTauri(page, { tabFollowing: true });
    await page.goto("/");
    const primary = page.locator('[data-pane="primary"]');
    const secondary = page.locator('[data-pane="secondary"]');
    await page.locator('[data-tree-id="location:places:place:downloads"]').click();
    await page.getByRole("button", { name: "Split vertically", exact: true }).click();
    await primary.locator("[data-file-entry]", { hasText: "projects" }).dblclick();
    await expectFollowing(page, projectsPath);
    await secondary.locator("[data-file-entry]", { hasText: "projects" }).click();
    await expectFollowing(page, downloadsPath);
    await page.locator('[data-tree-id^="location:favorites:"]').filter({ hasText: "Downloads" }).first().click();
    await secondary.locator("[data-file-entry]", { hasText: "projects" }).dblclick();
    await expectFollowing(page, projectsPath, "favorites");
    await primary.locator("[data-file-entry]", { hasText: "nested" }).click();
    await expectFollowing(page, projectsPath);
    await secondary.locator("[data-file-entry]", { hasText: "nested" }).click();
    await expectFollowing(page, projectsPath, "favorites");

    await secondary.locator(".file-list-tab").first().click({ button: "right" });
    await page.getByText("Move to Primary Pane", { exact: true }).click();
    await expect(secondary).toHaveCount(0);
    await expectFollowing(page, projectsPath, "favorites");
    await primary.locator("[data-file-entry]", { hasText: "nested" }).dblclick();
    await expectFollowing(page, `${projectsPath}\\nested`, "favorites");

    await page.getByRole("button", { name: "Split horizontally", exact: true }).click();
    await expect(secondary).toBeVisible();
    await primary.locator(".file-list-tab").first().locator(".file-list-tab-close").click();
    await primary.locator(".file-list-tab").first().locator(".file-list-tab-close").click();
    await expect(secondary).toHaveCount(0);
    await expectFollowing(page, `${projectsPath}\\nested`, "favorites");
  });

  test("uses Windows section names instead of the Linux ones", async ({
    page,
  }) => {
    await installWindowsMockTauri(page);
    await page.goto("/");

    await expect(page.locator('[data-tree-id="section:this-pc"]')).toContainText(
      "This PC",
    );
    await expect(
      page.locator('[data-tree-id="section:favorites"]'),
    ).toContainText("Quick Access");
    await expect(page.locator('[data-tree-id="section:trash"]')).toContainText(
      "Recycle Bin",
    );
    await expect(page.locator('[data-tree-id="section:wsl"]')).toContainText(
      "Linux",
    );
    await expect(page.locator('[data-tree-id="section:devices"]')).toHaveCount(
      0,
    );
  });

  test("hides platform sections the machine has nothing to put in", async ({
    page,
  }) => {
    await installWindowsMockTauri(page);
    await page.goto("/");

    await expect(page.locator('[data-tree-id="section:this-pc"]')).toBeVisible();
    await expect(page.locator('[data-tree-id="section:cloud"]')).toHaveCount(0);
    await expect(page.locator('[data-tree-id="section:libraries"]')).toHaveCount(
      0,
    );
    // Empty but required sections stay put so the user can still pin into them.
    await expect(
      page.locator('[data-tree-id="section:favorites"]'),
    ).toBeVisible();
  });

  test("shows drive capacity and the UNC target behind a mapped drive", async ({
    page,
  }) => {
    await installWindowsMockTauri(page);
    await page.goto("/");

    const systemDrive = page.locator(
      '[data-tree-id="location:this-pc:device:C"]',
    );
    await expect(systemDrive).toContainText("Windows (C:)");
    await expect(systemDrive.locator(".explorer-capacity")).toHaveAttribute(
      "title",
      /free of/,
    );

    const network = page.locator('[data-tree-id="section:network"]');
    if ((await network.getAttribute("aria-expanded")) !== "true") {
      await network.locator(".file-tree-trigger").click();
    }
    await expect(
      page
        .locator('[data-tree-id="location:network:network:Z"]')
        .locator(".explorer-inline-label"),
    ).toHaveAttribute("title", "\\\\fileserver\\share");
  });

  test("pins a user folder into Quick Access", async ({ page }) => {
    await installWindowsMockTauri(page);
    await page.goto("/");

    const documents = page.locator(
      '[data-tree-id="location:places:place:documents"]',
    );
    const pin = documents.locator(".explorer-pin-button");
    await expect(pin).toHaveAttribute(
      "title",
      "Pin Documents to Quick Access",
    );

    await pin.click();
    await expect(pin).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.locator('[data-tree-id^="location:favorites:"]'),
    ).toContainText("Documents");
  });

  test("does not offer a pin toggle for drives", async ({ page }) => {
    await installWindowsMockTauri(page);
    await page.goto("/");

    await expect(
      page
        .locator('[data-tree-id="location:this-pc:device:C"]')
        .locator(".explorer-pin-button"),
    ).toHaveCount(0);
  });
});

/**
 * The Libraries section is the one place where the user edits the catalog the
 * platform published: custom libraries are layered on top, and pre-defined
 * ones can be hidden without touching the underlying `.library-ms` files.
 */
test.describe("editable Libraries", () => {
  const PLATFORM_LIBRARIES = [
    {
      id: "library:Documents",
      label: "Documents",
      path: "C:\\Users\\tycho\\Documents",
    },
    {
      id: "library:Pictures",
      label: "Pictures",
      path: "C:\\Users\\tycho\\Pictures",
    },
  ];

  async function createLibrary(page: Page, name: string, verifyHelp = false) {
    await page
      .locator('[data-tree-id="section:libraries"]')
      .locator(".explorer-section-action")
      .click();
    const dialog = page.locator(".file-list-operation-dialog");
    await expect(dialog).toBeVisible();
    const nameInput = dialog.locator(".file-list-operation-dialog-input");
    await nameInput.fill(name);
    if (verifyHelp) {
      const helpButton = dialog.getByRole("button", {
        name: "Open New Library help",
      });
      await helpButton.click();
      const manual = page.getByRole("dialog", { name: "User Manual" });
      await expect(
        manual.getByRole("heading", { name: "Navigating" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeVisible();
      await expect(nameInput).toHaveValue(name);
      await expect(helpButton).toBeFocused();
    }
    await dialog.locator(".file-list-op-dialog-confirm").click();
    await expect(dialog).toHaveCount(0);
  }

  test("restores a platform Library in Primary even when Explorer never mounts", async ({ page }) => {
    await installWindowsMockTauri(page, { libraries: PLATFORM_LIBRARIES });
    await page.goto("/");
    await expandSection(page, "libraries");
    await page.locator('.activity-btn[aria-label="Library"]').click({ button: "right" });
    await page.getByRole("button", { name: "Move to Primary (Left)" }).click();
    const picker = page.locator(".grid-left").getByLabel("Active Library");
    await picker.click();
    await page.getByRole("option", { name: "Pictures", exact: true }).click();
    await page.reload();
    await expect(page.locator('[data-tree-id="section:libraries"]')).toHaveCount(0);
    await expect(picker).toContainText("Pictures");
    await expect(page.getByRole("button", { name: "Collect", exact: true })).toHaveAttribute("title", /Pictures/);
  });

  test("creates a custom library from the section header and browses it", async ({
    page,
  }) => {
    await installWindowsMockTauri(page, { libraries: PLATFORM_LIBRARIES });
    await page.goto("/");
    await expandSection(page, "libraries");

    await createLibrary(page, "Work", true);

    const library = page.locator('[data-tree-id="location:libraries:work"]');
    await expect(library).toContainText("Work");
    // Pre-defined libraries stay put alongside the custom one.
    await expect(
      page.locator('[data-tree-id="location:libraries:library:Documents"]'),
    ).toBeVisible();

    await library.click();
    await expect(page.locator(".file-list-empty-title")).toContainText(
      "This library is empty",
    );

    // A retracted Explorer is mounted again with a fresh platform catalog.
    await page.keyboard.press("Control+b");
    await expect(library).toHaveCount(0);
    await page.keyboard.press("Control+b");
    await expect(page.locator('[data-tree-id="section:this-pc"]')).toBeVisible();
    await expect(page.locator(".file-list-empty-title")).toContainText("This library is empty");
  });

  test("adds a folder to a library from the tree context menu", async ({
    page,
  }) => {
    await installWindowsMockTauri(page, { libraries: PLATFORM_LIBRARIES });
    await page.goto("/");
    await expandSection(page, "libraries");
    await createLibrary(page, "Work");

    await page
      .locator('[data-tree-id="location:places:place:documents"]')
      .click({ button: "right" });
    const menu = page.locator(".tree-context-menu");
    await menu.getByRole("menuitem", { name: "Add to Library" }).click();
    await menu.getByRole("menuitem", { name: "Work", exact: true }).click();
    await expect(menu).toHaveCount(0);

    await page.locator('[data-tree-id="location:libraries:work"]').click();
    await expect(
      page.locator(".file-list-name", { hasText: "Documents" }).first(),
    ).toBeVisible();
  });

  test("removes a pre-defined library and restores the defaults", async ({
    page,
  }) => {
    await installWindowsMockTauri(page, { libraries: PLATFORM_LIBRARIES });
    await page.goto("/");
    await expandSection(page, "libraries");

    const documents = page.locator(
      '[data-tree-id="location:libraries:library:Documents"]',
    );
    await documents.click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByRole("menuitem", { name: "Remove from Libraries" })
      .click();
    await expect(documents).toHaveCount(0);
    await expect(
      page.locator('[data-tree-id="location:libraries:library:Pictures"]'),
    ).toBeVisible();

    await page
      .locator('[data-tree-id="location:libraries:library:Pictures"]')
      .click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByRole("menuitem", { name: "Restore Default Libraries" })
      .click();
    await expect(documents).toBeVisible();
  });

  test("renames a custom library without losing its members", async ({
    page,
  }) => {
    await installWindowsMockTauri(page, { libraries: PLATFORM_LIBRARIES });
    await page.goto("/");
    await expandSection(page, "libraries");
    await createLibrary(page, "Work");

    await page
      .locator('[data-tree-id="location:libraries:work"]')
      .click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByRole("menuitem", { name: "Rename Library" })
      .click();

    const dialog = page.locator(".file-list-operation-dialog");
    await dialog.locator("..").click({ position: { x: 4, y: 4 } });
    await expect(dialog).toBeVisible();
    const nameInput = dialog.locator(".file-list-operation-dialog-input");
    await nameInput.fill("Projects");
    const helpButton = dialog.getByRole("button", {
      name: "Open Rename Library help",
    });
    await helpButton.click();
    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(
      manual.getByRole("heading", { name: "Navigating" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(nameInput).toHaveValue("Projects");
    await expect(helpButton).toBeFocused();
    await dialog.locator(".file-list-op-dialog-confirm").click();

    // The id is stable across renames so persisted virtual paths keep working.
    await expect(
      page.locator('[data-tree-id="location:libraries:work"]'),
    ).toContainText("Projects");
  });

  test("reveals a newly added folder in an already-expanded library", async ({
    page,
  }) => {
    await installWindowsMockTauri(page, { libraries: PLATFORM_LIBRARIES });
    await page.goto("/");
    await expandSection(page, "libraries");
    await createLibrary(page, "Work");

    // Expand while the library is still empty: the fix is that the row keeps
    // its expanded state and re-fetches its members when they change. (An
    // empty branch renders like a leaf, so assert on `data-expanded`.)
    const library = page.locator('[data-tree-id="location:libraries:work"]');
    await library.locator(".file-tree-trigger").click();
    await expect(library).toHaveAttribute("data-expanded", "true");

    // Browse it too, so the file list has to refresh alongside the tree.
    await library.click();
    await expect(page.locator(".file-list-empty-title")).toContainText(
      "This library is empty",
    );

    await page
      .locator('[data-tree-id="location:places:place:documents"]')
      .click({ button: "right" });
    const menu = page.locator(".tree-context-menu");
    await menu.getByRole("menuitem", { name: "Add to Library" }).click();
    await menu.getByRole("menuitem", { name: "Work", exact: true }).click();

    const member = page.locator('[data-tree-id^="location:libraries:work:"]');
    await expect(member).toHaveCount(1);
    await expect(member).toContainText("Documents");
    await expect(
      page.locator(".file-list-name", { hasText: "Documents" }).first(),
    ).toBeVisible();
  });

  test("adds a folder to a pre-defined library and keeps its default contents", async ({
    page,
  }) => {
    await installWindowsMockTauri(page, { libraries: PLATFORM_LIBRARIES });
    await page.goto("/");
    await expandSection(page, "libraries");

    await page
      .locator('[data-tree-id="location:places:place:home"]')
      .click({ button: "right" });
    const menu = page.locator(".tree-context-menu");
    await menu.getByRole("menuitem", { name: "Add to Library" }).click();
    await menu.getByRole("menuitem", { name: "Documents", exact: true }).click();
    await expect(menu).toHaveCount(0);

    // Adopting keeps the row in place; it now expands to show the folder the
    // platform resolved plus the one the user added.
    const documents = page.locator(
      '[data-tree-id="location:libraries:library:Documents"]',
    );
    await documents.locator(".file-tree-trigger").click();
    await expect(
      page.locator('[data-tree-id^="location:libraries:library:Documents:"]'),
    ).toHaveCount(2);

    // Resetting drops the override and restores the plain platform shortcut.
    await documents.click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByRole("menuitem", { name: "Reset Library to Default" })
      .click();
    await expect(
      page.locator('[data-tree-id^="location:libraries:library:Documents:"]'),
    ).toHaveCount(0);
    await expect(documents).toBeVisible();
  });
});
