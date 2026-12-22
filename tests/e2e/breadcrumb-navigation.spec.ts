import { expect, test, type Page } from "@playwright/test";

/** Alpha UX R11: breadcrumb folder lists and path Tab completion. */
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
      "/work": [["other", true], ["project", true], ["notes.txt", false]],
      "/work/other": [["deep", true]],
      "/work/other/deep": [["an-unusually-long-folder-name", true]],
      "/work/other/deep/an-unusually-long-folder-name": [["leaf.txt", false]],
      "/work/project": [["src", true], ["a.txt", false]],
    };

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        return { name: "root", path: args?.rootPath ?? "/", isDirectory: true, children: [] };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        const entries = (listings[path] ?? []).map(([name, isDirectory]) => ({
          name,
          path: `${path === "/" ? "" : path}/${name}`,
          isDirectory,
          size: 10,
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

const pane = (page: Page, id: "primary" | "secondary") => page.locator(`[data-pane="${id}"]`);
const currentFolder = (page: Page, id: "primary" | "secondary") =>
  pane(page, id).locator(".file-list-breadcrumb-segment.is-current");
const folderMenu = (page: Page, path: string) =>
  page.getByRole("dialog", { name: `Folders in ${path}` });

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(currentFolder(page, "primary")).toHaveText("project");
});

test("a chevron lists subfolders, preselects the next crumb, filters, and navigates", async ({
  page,
}) => {
  await pane(page, "primary").getByRole("button", { name: "Folders in work" }).click();
  const menu = folderMenu(page, "/work");
  await expect(menu.getByRole("option")).toHaveText(["other", "project"]);
  await expect(menu.getByRole("option", { name: "project" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(menu.getByLabel("Filter folders")).toBeFocused();

  await page.keyboard.type("oth");
  await expect(menu.getByRole("option")).toHaveText(["other"]);
  await page.keyboard.press("Enter");
  await expect(menu).toBeHidden();
  await expect(currentFolder(page, "primary")).toHaveText("other");
});

test("Escape and outside clicks close the folder list without navigating", async ({ page }) => {
  const chevron = pane(page, "primary").getByRole("button", { name: "Folders in project" });
  await chevron.click();
  const menu = folderMenu(page, "/work/project");
  await expect(menu.getByRole("option")).toHaveText(["src"]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  await chevron.click();
  await expect(menu).toBeVisible();
  await chevron.click();
  await expect(menu).toBeHidden();

  await chevron.click();
  await pane(page, "primary").locator("tbody").click({ position: { x: 5, y: 5 } });
  await expect(menu).toBeHidden();
  await expect(currentFolder(page, "primary")).toHaveText("project");
});

test("Alt+Down from the file list opens the current folder's list in either pane", async ({
  page,
}) => {
  const firstRow = pane(page, "primary").locator("tbody [data-file-entry]").first();
  await firstRow.click();
  await page.keyboard.press("Alt+ArrowDown");
  const menu = folderMenu(page, "/work/project");
  await expect(menu.getByRole("option")).toHaveText(["src"]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(firstRow).toHaveClass(/selected/);
  await page.keyboard.press("ArrowDown");
  await expect(pane(page, "primary").locator("tbody [data-file-entry].selected")).toHaveCount(1);

  await page.getByTitle("Split vertically").click();
  await pane(page, "secondary").locator("tbody [data-file-entry]").first().click();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(currentFolder(page, "secondary")).toHaveText("src");
  await expect(currentFolder(page, "primary")).toHaveText("project");
});

test("Alt+Down on a focused crumb opens its folder list", async ({ page }) => {
  await pane(page, "primary")
    .getByRole("button", { name: "Navigate to /work", exact: true })
    .focus();
  await page.keyboard.press("Alt+ArrowDown");
  const menu = folderMenu(page, "/work");
  await expect(menu.getByRole("option", { name: "project" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(currentFolder(page, "primary")).toHaveText("other");
});

test("Tab completes and cycles folder names in the path field", async ({ page }) => {
  await pane(page, "primary").locator("tbody [data-file-entry]").first().click();
  await page.keyboard.press("Control+L");
  const input = pane(page, "primary").getByLabel("Edit current path");
  await expect(input).toBeFocused();

  await input.fill("/work/");
  await input.press("Tab");
  await expect(input).toHaveValue("/work/other");
  await expect(input).toBeFocused();
  await input.press("Tab");
  await expect(input).toHaveValue("/work/project");
  await input.press("Shift+Tab");
  await expect(input).toHaveValue("/work/other");

  await input.fill("/work/PR");
  await input.press("Tab");
  await expect(input).toHaveValue("/work/project");
  await input.press("Enter");
  await expect(currentFolder(page, "primary")).toHaveText("project");

  await pane(page, "primary").locator("tbody [data-file-entry]").first().click();
  await page.keyboard.press("Control+L");
  await input.fill("/work/zz");
  await input.press("Tab");
  await expect(input).toHaveValue("/work/zz");
  await expect(input).toBeFocused();
});

test("the secondary pane has the same folder list and completion", async ({ page }) => {
  await page.getByTitle("Split vertically").click();
  await expect(currentFolder(page, "secondary")).toHaveText("project");

  await pane(page, "secondary").getByRole("button", { name: "Folders in work" }).click();
  await folderMenu(page, "/work").getByRole("option", { name: "other" }).click();
  await expect(currentFolder(page, "secondary")).toHaveText("other");
  await expect(currentFolder(page, "primary")).toHaveText("project");

  await pane(page, "secondary").locator("tbody [data-file-entry]").first().click();
  await page.keyboard.press("Control+L");
  const input = pane(page, "secondary").getByLabel("Edit current path");
  await expect(input).toBeFocused();
  await input.fill("/work/other/d");
  await input.press("Tab");
  await expect(input).toHaveValue("/work/other/deep");
});

test("narrow panes collapse leading crumbs into a parent-folder menu", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.getByTitle("Split vertically").click();
  const primary = pane(page, "primary");
  await primary.locator("tbody [data-file-entry]").first().click();
  await page.keyboard.press("Control+l");
  await page.keyboard.type("/work/other/deep/an-unusually-long-folder-name");
  await page.keyboard.press("Enter");
  await expect(currentFolder(page, "primary")).toHaveText("an-unusually-long-folder-name");

  const ellipsis = primary.getByRole("button", { name: "Show parent folders" });
  await expect(ellipsis).toBeVisible();
  await expect(primary.locator(".file-list-breadcrumb-segment", { hasText: "work" })).toHaveCount(0);

  await ellipsis.click();
  const menu = page.getByRole("menu", { name: "Parent folders" });
  await expect(menu.getByRole("menuitem", { name: "work", exact: true })).toBeVisible();
  await expect(primary.getByLabel("Edit current path")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(ellipsis).toBeFocused();

  await ellipsis.click();
  await menu.getByRole("menuitem", { name: "other", exact: true }).click();
  await expect(currentFolder(page, "primary")).toHaveText("other");

  // Widening the window brings every crumb back.
  await page.setViewportSize({ width: 1920, height: 900 });
  await expect(ellipsis).toBeHidden();
  await expect(primary.locator(".file-list-breadcrumb-segment")).toHaveText(["root", "work", "other"]);
});
