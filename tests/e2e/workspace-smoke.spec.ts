import { test, expect, type Page } from "@playwright/test";

test("workspace shell loads", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator(".workspace-shell")).toBeVisible();
  await expect(page.locator(".grid-center")).toBeVisible();
  await expect(page.locator(".activity-bar")).toBeVisible();
});

test("explorer module is visible in shell", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByText("Explorer").first()).toBeVisible();
});

async function installMockTauri(page: Page, catalogUnavailable = false) {
  await page.addInitScript((unavailable) => {
    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "get_sidebar_locations") {
        if (unavailable) throw new Error("Catalog unavailable");
        return {
          platform: "linux", warning: null,
          sections: [{
            id: "places", label: "Places", source: "platform", hideWhenEmpty: false,
            items: [{ id: "place:home", label: "Home", path: "/home/tester", icon: "home", kind: "place" }],
          }],
        };
      }
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return {
          name: "root",
          path: rootPath,
          isDirectory: true,
          children: [
            { name: "alpha", path: `${rootPath}/alpha`, isDirectory: true, children: [] },
          ],
        };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        return { path, entries: [] };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  }, catalogUnavailable);
}

test("a failed native catalog never labels the filesystem root as Home", async ({ page }) => {
  await installMockTauri(page, true);
  await page.goto("/");
  await expect(page.locator(".file-tree-load-error")).toBeVisible();
  await expect(page.locator(".file-tree").getByText("Root", { exact: true })).toBeVisible();
  await expect(page.locator(".file-tree").getByText("Home", { exact: true })).toHaveCount(0);
});

test.describe("center panel always shows the file lister after navigation", () => {
  test("the left gutter has no separate Home shortcut, and tree navigation keeps the file lister visible", async ({
    page,
  }) => {
    await installMockTauri(page);
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    // The redundant top-level "Home" gutter shortcut has been removed —
    // Home is only available as a section inside the Explorer side panel.
    await expect(
      page.locator(".activity-bar").getByRole("button", { name: "Home" }),
    ).toHaveCount(0);

    // File lister is visible by default.
    await expect(page.locator(".file-list-container")).toBeVisible();
    await expect(page.locator('[data-file-pane-root="/home/tester"]')).toBeVisible();

    // Clicking a tree node keeps the file lister in view (regression test:
    // previously nothing switched the center panel back to "file-list").
    // Home is collapsed on a fresh profile, so open it first.
    const home = page.locator('[data-tree-id="location:places:place:home"]');
    await expect(home).toBeVisible();
    await home.locator(".file-tree-trigger").click();

    const alphaRow = page.locator(".file-tree .file-tree-node", {
      hasText: "alpha",
    });
    await expect(alphaRow).toBeVisible();
    await alphaRow.click();
    await expect(page.locator(".file-list-container")).toBeVisible();
  });

  test("restoring Places waits for Home and an expanded row follows catalog path changes", async ({ page }) => {
    await page.addInitScript(() => {
      const home = "/home/tester";
      localStorage.setItem("tycho:workspace-state", JSON.stringify({
        version: 9, selectedPath: home, activeTabId: "home",
        tabs: [{ id: "home", path: home, explorerSourceId: "places" }],
      }));
      const callbacks = new Map<number, () => void>();
      let homePath = home;
      const wait = (event: string) => new Promise<void>((resolve) => {
        window.addEventListener(event, () => resolve(), { once: true });
      });
      const catalog = wait("release-catalog");
      const slow = wait("release-old-tree");
      const reads: string[] = [];
      Object.assign(window, {
        treeReads: reads,
        __TAURI_INTERNALS__: {
          transformCallback(callback: () => void) {
            const id = callbacks.size + 1;
            callbacks.set(id, callback);
            return id;
          },
          async invoke(cmd: string, args: { event: string; handler: number; rootPath: string; path: string }) {
            if (cmd === "plugin:event|listen") {
              if (args.event === "sidebar-locations-changed") {
                window.addEventListener("change-home", (event) => {
                  homePath = (event as CustomEvent<string>).detail;
                  callbacks.get(args.handler)?.();
                });
                document.documentElement.dataset.catalogListener = "ready";
              }
              return args.handler;
            }
            if (cmd === "get_sidebar_locations") {
              await catalog;
              if (!homePath) throw new Error("Catalog unavailable");
              return {
                platform: "linux", warning: null,
                sections: [{
                  id: "places", label: "Places", source: "platform", hideWhenEmpty: false,
                  items: [{ id: "place:home", label: "Home", path: homePath, icon: "home", kind: "place" }],
                }, {
                  id: "devices", label: "Devices", source: "platform", hideWhenEmpty: false,
                  items: [{ id: "device:root", label: "Filesystem", path: "/", icon: "hard_drive", kind: "device" }],
                }],
              };
            }
            if (cmd === "read_dir_tree") {
              const path = args.rootPath;
              reads.push(path);
              if (path === "/slow") await slow;
              const name = path === "/" ? "boot" : path === home ? "projects" : "photos";
              return {
                name: "root", path, isDirectory: true,
                children: [{ name, path: `${path}/${name}`, isDirectory: true, children: [] }],
              };
            }
            if (cmd === "list_directory") return { path: args.path, entries: [] };
            throw new Error(`Unsupported command: ${cmd}`);
          },
        },
      });
    });
    await page.goto("/");
    const reads = () => page.evaluate(() => (window as typeof window & { treeReads: string[] }).treeReads);
    const changeHome = (path: string) => page.evaluate((detail) =>
      window.dispatchEvent(new CustomEvent("change-home", { detail })), path);
    const row = (path: string) => page.locator(`[data-tree-id="location:places:place:home:${path}"]`);
    await expect(page.locator('[data-file-pane-root="/home/tester"]')).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-catalog-listener", "ready");
    expect(await reads()).toEqual([]);
    await page.evaluate(() => window.dispatchEvent(new Event("release-catalog")));
    await expect(row("/home/tester/projects")).toBeVisible();
    await changeHome("/slow");
    await expect.poll(reads).toContain("/slow");
    await expect(row("/home/tester/projects")).toHaveCount(0);
    await changeHome("/new");
    await expect(row("/new/photos")).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("release-old-tree")));
    await expect(row("/slow/photos")).toHaveCount(0);
    await changeHome("");
    await expect(page.locator(".file-tree-load-error")).toBeVisible();
    await expect(row("/new/photos")).toBeVisible();
    expect(await reads()).toEqual(["/home/tester", "/slow", "/new"]);
  });
});
