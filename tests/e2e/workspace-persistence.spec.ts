import { expect, test, type Page } from "@playwright/test";

async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tycho:workspace-state",
      JSON.stringify({
        version: 1,
        openPaths: ["/", "/docs"],
        activePath: "/docs",
        selectedPath: "/docs",
      }),
    );

    const fs = new Map<
      string,
      Array<{
        name: string;
        isDirectory: boolean;
        size: number;
        modified: number;
      }>
    >();

    const normalize = (path: string) =>
      path.replace(/\\/g, "/").replace(/\/+$/, "") || "/";

    const join = (dir: string, name: string) => {
      const base = normalize(dir);
      return base === "/" ? `/${name}` : `${base}/${name}`;
    };

    const getLeaf = (path: string) => {
      const value = normalize(path);
      if (value === "/") return "root";
      const idx = value.lastIndexOf("/");
      return idx >= 0 ? value.slice(idx + 1) : value;
    };

    fs.set("/", [
      { name: "docs", isDirectory: true, size: 0, modified: 1 },
      { name: "todo.txt", isDirectory: false, size: 20, modified: 2 },
    ]);
    fs.set("/docs", [
      { name: "notes.txt", isDirectory: false, size: 12, modified: 3 },
    ]);

    const buildTree = (path: string): any => {
      const normalized = normalize(path);
      return {
        name: getLeaf(normalized),
        path: normalized,
        isDirectory: true,
        children: (fs.get(normalized) ?? [])
          .filter((entry) => entry.isDirectory)
          .map((entry) => buildTree(join(normalized, entry.name))),
      };
    };

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        return buildTree(args?.rootPath ?? "/");
      }

      if (cmd === "list_directory") {
        const path = normalize(args?.path ?? "/");
        const entries = (fs.get(path) ?? []).map((entry) => ({
          ...entry,
          path: join(path, entry.name),
        }));
        return { path, entries };
      }

      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

async function installMockTauriWithSplit(
  page: Page,
  restoreSplitWorkspace = true,
) {
  await installMockTauri(page);
  await page.addInitScript((restoreSplit) => {
    localStorage.setItem(
      "tycho:workspace-state",
      JSON.stringify({
        version: 6,
        tabs: [{ id: "primary", path: "/", presentation: {} }],
        activeTabId: "primary",
        selectedPath: "/",
        split: {
          orientation: "horizontal",
          splitRatio: 0.3,
          focusedPane: "secondary",
          tabs: [
            { id: "secondary-root", path: "/", presentation: {} },
            { id: "secondary-docs", path: "/docs", presentation: {} },
          ],
          activeTabId: "secondary-docs",
        },
      }),
    );
    localStorage.setItem(
      "tycho:settings",
      JSON.stringify({ version: 13, restoreSplitWorkspace: restoreSplit }),
    );
  }, restoreSplitWorkspace);
}

async function installMockTauriWithTabViewState(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tycho:workspace-state",
      JSON.stringify({
        version: 1,
        openPaths: ["/", "/docs"],
        activePath: "/docs",
        selectedPath: "/docs",
        tabViewState: {
          "/docs": { sortBy: "size", sortAsc: false, filterText: "" },
        },
      }),
    );

    const fs = new Map<
      string,
      Array<{
        name: string;
        isDirectory: boolean;
        size: number;
        modified: number;
      }>
    >();

    const normalize = (path: string) =>
      path.replace(/\\/g, "/").replace(/\/+$/, "") || "/";

    const join = (dir: string, name: string) => {
      const base = normalize(dir);
      return base === "/" ? `/${name}` : `${base}/${name}`;
    };

    const getLeaf = (path: string) => {
      const value = normalize(path);
      if (value === "/") return "root";
      const idx = value.lastIndexOf("/");
      return idx >= 0 ? value.slice(idx + 1) : value;
    };

    fs.set("/", [
      { name: "docs", isDirectory: true, size: 0, modified: 1 },
      { name: "todo.txt", isDirectory: false, size: 20, modified: 2 },
    ]);
    fs.set("/docs", [
      { name: "notes.txt", isDirectory: false, size: 12, modified: 3 },
      { name: "api.md", isDirectory: false, size: 48, modified: 4 },
    ]);

    const buildTree = (path: string): any => {
      const normalized = normalize(path);
      return {
        name: getLeaf(normalized),
        path: normalized,
        isDirectory: true,
        children: (fs.get(normalized) ?? [])
          .filter((entry) => entry.isDirectory)
          .map((entry) => buildTree(join(normalized, entry.name))),
      };
    };

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        return buildTree(args?.rootPath ?? "/");
      }

      if (cmd === "list_directory") {
        const path = normalize(args?.path ?? "/");
        const entries = (fs.get(path) ?? []).map((entry) => ({
          ...entry,
          path: join(path, entry.name),
        }));
        return { path, entries };
      }

      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

test("restores open directory tabs and active directory across reload", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await expect(page.locator(".file-list-tab")).toHaveCount(2);
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(1);
  await expect(page.locator("tbody [data-file-entry]")).toContainText("notes.txt");

  await page.reload();

  await expect(page.locator(".file-list-tab")).toHaveCount(2);
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(1);
  await expect(page.locator("tbody [data-file-entry]")).toContainText("notes.txt");
});

test("restores per-tab sort state across reload", async ({ page }) => {
  await installMockTauriWithTabViewState(page);
  await page.goto("/");

  // Active tab should be /docs sorted by size descending
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(2);

  // Sort arrow should be on the Size column pointing down (descending)
  const sizeHeader = page.locator("th").filter({ hasText: /^Size/ });
  await expect(sizeHeader.locator(".file-list-sort-arrow")).toContainText("↓");

  // Reload and re-assert sort state is preserved
  await page.reload();
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(2);
  const sizeHeaderAfter = page.locator("th").filter({ hasText: /^Size/ });
  await expect(sizeHeaderAfter.locator(".file-list-sort-arrow")).toContainText(
    "↓",
  );
});

test("restores split geometry, secondary tabs, focus, and close state", async ({
  page,
}) => {
  await installMockTauriWithSplit(page);
  await page.goto("/");

  const splitZone = page.locator(".split-zone");
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(splitZone).toHaveClass(/horizontal/);
  await expect(splitZone).toHaveCSS(
    "grid-template-rows",
    /(?:0\.3fr|30%|[0-9.]+px) 32px/,
  );
  await expect(secondary).toHaveAttribute("data-pane-active", "true");
  await expect(secondary.locator(".file-list-tab")).toHaveCount(2);
  await expect(secondary.locator(".file-list-tab.is-active")).toContainText(
    "docs",
  );

  await page.reload();
  await expect(splitZone).toHaveClass(/horizontal/);
  await expect(secondary).toHaveAttribute("data-pane-active", "true");
  await expect(secondary.locator(".file-list-tab")).toHaveCount(2);
  await expect(secondary.locator(".file-list-tab.is-active")).toContainText(
    "docs",
  );

  await page.getByTitle("Split vertically").click();
  await expect(splitZone).toHaveClass(/vertical/);
  await expect(secondary).toBeVisible();

  await page.getByTitle("Split horizontally").click();
  await expect(splitZone).toHaveClass(/horizontal/);
  await expect(secondary).toBeVisible();

  await page.getByTitle("Single pane").click();
  await expect(secondary).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const raw = localStorage.getItem("tycho:workspace-state");
      return raw ? JSON.parse(raw).split : undefined;
    }),
  ).toBeNull();
});

test("restores only the primary pane when split restoration is disabled", async ({
  page,
}) => {
  await installMockTauriWithSplit(page, false);
  await page.goto("/");

  await expect(page.locator('[data-pane="primary"]')).toBeVisible();
  await expect(page.locator('[data-pane="secondary"]')).toHaveCount(0);
  await expect(page.locator(".split-zone")).not.toHaveClass(/horizontal|vertical/);
});

test("saves, loads, and deletes workspace profiles via Manage Profiles", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody [data-file-entry]")).toContainText("notes.txt");

  // Open Manage Profiles and create a profile from the current state (/docs).
  await page.locator(".activity-bar").getByRole("button", { name: "Workspace profile switcher" }).click();
  await page.locator(".header-profile-switcher-menu-item", {
    hasText: "Manage Profiles...",
  }).click();

  const dialog = page.locator(".manage-profiles-dialog");
  await expect(dialog).toBeVisible();

  await dialog.locator(".manage-profiles-new-input").fill("docs profile");
  await dialog
    .getByRole("button", { name: "New from Current State" })
    .click();
  await expect(dialog.locator(".manage-profiles-status")).toContainText(
    'Created profile "docs profile" from current state.',
  );
  await expect(
    dialog.locator(".manage-profiles-row", { hasText: "docs profile" }),
  ).toContainText("Active");

  // Close, navigate to root, reopen and save a second profile from that state.
  await dialog.locator(".settings-dialog-close").click();
  await page
    .locator(".file-list-breadcrumb-segment:not(.is-current)")
    .first()
    .click();
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(2);

  await page.locator(".activity-bar").getByRole("button", { name: "Workspace profile switcher" }).click();
  await page.locator(".header-profile-switcher-menu-item", {
    hasText: "Manage Profiles...",
  }).click();
  await dialog.locator(".manage-profiles-new-input").fill("root profile");
  await dialog
    .getByRole("button", { name: "New from Current State" })
    .click();
  await expect(dialog.locator(".manage-profiles-status")).toContainText(
    'Created profile "root profile" from current state.',
  );

  // Switch back to "docs profile" and confirm the workspace state is restored.
  await dialog
    .locator(".manage-profiles-row", { hasText: "docs profile" })
    .getByRole("button", { name: "Switch", exact: true })
    .click();
  await expect(dialog.locator(".manage-profiles-status")).toContainText(
    "Switched to profile: docs profile",
  );
  await dialog.locator(".settings-dialog-close").click();
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody [data-file-entry]")).toContainText("notes.txt");

  // Delete "root profile" and confirm it's gone from both the dialog and storage.
  await page.locator(".activity-bar").getByRole("button", { name: "Workspace profile switcher" }).click();
  await page.locator(".header-profile-switcher-menu-item", {
    hasText: "Manage Profiles...",
  }).click();
  await dialog
    .locator(".manage-profiles-row", { hasText: "root profile" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await dialog
    .locator(".manage-profiles-row", { hasText: "root profile" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(dialog.locator(".manage-profiles-status")).toContainText(
    'Deleted "root profile"',
  );
  await expect(
    dialog.locator(".manage-profiles-row", { hasText: "root profile" }),
  ).toHaveCount(0);

  const profileKeys = await page.evaluate(() => {
    const raw = localStorage.getItem("tycho:workspace-profiles");
    if (!raw) {
      return [] as string[];
    }
    try {
      const parsed = JSON.parse(raw) as { profiles?: Record<string, unknown> };
      return Object.keys(parsed.profiles ?? {}).sort();
    } catch {
      return [] as string[];
    }
  });

  expect(profileKeys).toEqual(["Default", "docs profile"]);
});
