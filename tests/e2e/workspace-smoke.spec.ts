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

async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return {
          name: "root",
          path: rootPath,
          isDirectory: true,
          children: [
            { name: "alpha", path: "/alpha", isDirectory: true, children: [] },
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
  });
}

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
});
