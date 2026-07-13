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
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("notes.txt");

  await page.reload();

  await expect(page.locator(".file-list-tab")).toHaveCount(2);
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("notes.txt");
});

test("restores per-tab sort state across reload", async ({ page }) => {
  await installMockTauriWithTabViewState(page);
  await page.goto("/");

  // Active tab should be /docs sorted by size descending
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody tr")).toHaveCount(2);

  // Sort arrow should be on the Size column pointing down (descending)
  const sizeHeader = page.locator("th").filter({ hasText: /^Size/ });
  await expect(sizeHeader.locator(".file-list-sort-arrow")).toContainText("↓");

  // Reload and re-assert sort state is preserved
  await page.reload();
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody tr")).toHaveCount(2);
  const sizeHeaderAfter = page.locator("th").filter({ hasText: /^Size/ });
  await expect(sizeHeaderAfter.locator(".file-list-sort-arrow")).toContainText(
    "↓",
  );
});

test("saves, loads, and deletes workspace profiles from header controls", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody tr")).toContainText("notes.txt");

  await page.getByLabel("Profile name").fill("docs profile");
  await page.getByLabel("Save workspace profile").click();
  await expect(page.locator(".header-profile-status")).toContainText(
    "Saved profile: docs profile",
  );

  await page
    .locator(".file-list-breadcrumb-segment:not(.is-current)")
    .first()
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(2);

  await page.getByLabel("Profile name").fill("root profile");
  await page.getByLabel("Save workspace profile").click();
  await expect(page.locator(".header-profile-status")).toContainText(
    "Saved profile: root profile",
  );

  await page
    .getByLabel("Saved workspace profiles")
    .selectOption("docs profile");
  await page.getByLabel("Load workspace profile").click();
  await expect(page.locator(".header-profile-status")).toContainText(
    "Loaded profile: docs profile",
  );
  await expect(page.locator(".file-list-tab.is-active")).toContainText("docs");
  await expect(page.locator("tbody tr")).toContainText("notes.txt");

  await page
    .getByLabel("Saved workspace profiles")
    .selectOption("root profile");
  await page.getByLabel("Delete workspace profile").click();
  await expect(page.locator(".header-profile-status")).toContainText(
    "Deleted profile: root profile",
  );
  await expect(
    page.locator(".header-profile-select option[value='root profile']"),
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

  expect(profileKeys).toEqual(["docs profile"]);
});
