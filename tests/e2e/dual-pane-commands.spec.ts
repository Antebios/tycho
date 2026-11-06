import { expect, test, type Page } from "@playwright/test";

/** Alpha UX R9: Copy To / Move To, pane commands, footers, and the global status bar. */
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

    const listings: Record<string, Array<{ name: string; isDirectory: boolean; size: number }>> = {
      "/": [{ name: "work", isDirectory: true, size: 0 }],
      "/work": [
        { name: "other", isDirectory: true, size: 0 },
        { name: "project", isDirectory: true, size: 0 },
      ],
      "/work/other": [{ name: "readme.md", isDirectory: false, size: 512 }],
      "/work/project": [
        { name: "src", isDirectory: true, size: 0 },
        { name: "a.txt", isDirectory: false, size: 1024 },
        { name: "b.txt", isDirectory: false, size: 2048 },
      ],
      "/work/project/src": [],
    };
    const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";
    const leafOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        return { name: "root", path: args?.rootPath ?? "/", isDirectory: true, children: [] };
      }
      if (cmd === "get_volume_space") {
        return { totalBytes: 100 * 1024 ** 3, freeBytes: 25 * 1024 ** 3 };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        const entries = (listings[path] ?? []).map((entry) => ({
          ...entry,
          path: `${path === "/" ? "" : path}/${entry.name}`,
          modified: 1700000000,
          created: 1690000000,
          accessed: 1710000000,
          readonly: false,
        }));
        return { path, entries };
      }
      if (cmd === "execute_file_operation") {
        const operation = args?.operation;
        if (operation?.kind === "copy" || operation?.kind === "cut") {
          const source = operation.sourcePath as string;
          const targetDirectory = operation.targetDirectory as string;
          const sourceList = listings[parentOf(source)] ?? [];
          const entry = sourceList.find((candidate) => candidate.name === leafOf(source));
          if (!entry || !listings[targetDirectory]) {
            return { success: false, operation: operation.kind, sourcePath: source, targetPath: null, error: "not found" };
          }
          listings[targetDirectory].push({ ...entry });
          if (operation.kind === "cut") {
            listings[parentOf(source)] = sourceList.filter((candidate) => candidate !== entry);
          }
          return {
            success: true,
            operation: operation.kind,
            sourcePath: source,
            targetPath: `${targetDirectory}/${entry.name}`,
            error: null,
          };
        }
        return { success: false, operation: operation?.kind, sourcePath: null, targetPath: null, error: "unsupported" };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

const pane = (page: Page, id: "primary" | "secondary") => page.locator(`[data-pane="${id}"]`);
const row = (page: Page, id: "primary" | "secondary", name: string) =>
  pane(page, id).locator("tbody [data-file-entry]").filter({ hasText: name });
const currentFolder = (page: Page, id: "primary" | "secondary") =>
  pane(page, id).locator(".file-list-breadcrumb-segment.is-current");
const footer = (page: Page, id: "primary" | "secondary") =>
  pane(page, id).locator(".file-list-footer");

async function splitWithSecondaryAtOther(page: Page) {
  await page.getByTitle("Split vertically").click();
  await expect(currentFolder(page, "secondary")).toHaveText("project");
  await pane(page, "secondary").getByRole("button", { name: "Folders in work" }).click();
  await page.getByRole("dialog", { name: "Folders in /work" }).getByRole("option", { name: "other" }).click();
  await expect(currentFolder(page, "secondary")).toHaveText("other");
}

async function runMenuCommand(page: Page, menu: string, item: string, submenu?: string) {
  await page.getByRole("button", { name: menu, exact: true }).click();
  const dropdown = page.locator(`.dropdown-menu[aria-label="${menu} menu"]`);
  if (submenu) await dropdown.getByRole("menuitem", { name: submenu }).click();
  await dropdown.getByRole("menuitem", { name: item }).click();
}

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(row(page, "primary", "a.txt")).toBeVisible();
});

test("pane footers show counts, selected size, and free space", async ({ page }) => {
  await expect(footer(page, "primary")).toContainText("3 items");
  await expect(footer(page, "primary")).toContainText("25.0 GB free");

  await row(page, "primary", "a.txt").click();
  await row(page, "primary", "b.txt").click({ modifiers: ["Shift"] });
  await expect(footer(page, "primary")).toContainText("2 selected (3.0 KB)");

  await splitWithSecondaryAtOther(page);
  await expect(footer(page, "secondary")).toContainText("1 item");
  await expect(footer(page, "secondary")).toContainText("25.0 GB free");
});

test("the status bar is global by default", async ({ page }) => {
  const statusBar = page.locator(".status-bar");
  await expect(statusBar.locator(".status-item")).toHaveCount(2);
  await expect(statusBar).toContainText("Idle");
  await expect(statusBar).not.toContainText("selected");
});

test("Copy To and Move To default to the other pane's folder", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await row(page, "primary", "a.txt").click();

  await runMenuCommand(page, "Edit", "Copy To...");
  const dialog = page.getByRole("dialog", { name: "Copy To" });
  const destination = dialog.getByLabel("Destination folder");
  await expect(destination).toHaveValue("/work/other");
  await expect(destination).toBeFocused();
  await dialog.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, "secondary", "a.txt")).toBeVisible();
  await expect(row(page, "primary", "a.txt")).toBeVisible();

  await row(page, "primary", "b.txt").click();
  await runMenuCommand(page, "Edit", "Move To...");
  const moveDialog = page.getByRole("dialog", { name: "Move To" });
  await expect(moveDialog.getByLabel("Destination folder")).toHaveValue("/work/other");
  await moveDialog.getByLabel("Destination folder").press("Enter");
  await expect(row(page, "secondary", "b.txt")).toBeVisible();
  await expect(row(page, "primary", "b.txt")).toHaveCount(0);
});

test("without a split, Copy To starts at the current folder and Escape cancels", async ({
  page,
}) => {
  await row(page, "primary", "a.txt").click();
  await runMenuCommand(page, "Edit", "Copy To...");
  const dialog = page.getByRole("dialog", { name: "Copy To" });
  await expect(dialog.getByLabel("Destination folder")).toHaveValue("/work/project");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "View", exact: true }).click();
  const viewMenu = page.locator('.dropdown-menu[aria-label="View menu"]');
  await viewMenu.getByRole("menuitem", { name: "Layout" }).click();
  await expect(viewMenu.getByRole("menuitem", { name: "Swap Panes" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

test("Swap, Mirror, and Focus Other Pane act on the split", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await row(page, "primary", "a.txt").click();

  await runMenuCommand(page, "View", "Swap Panes", "Layout");
  await expect(currentFolder(page, "primary")).toHaveText("other");
  await expect(currentFolder(page, "secondary")).toHaveText("project");

  await page.keyboard.press("Control+Shift+O");
  await expect(pane(page, "secondary")).toHaveAttribute("data-pane-active", "true");
  await expect(pane(page, "secondary")).toBeFocused();
  await page.keyboard.press("Control+Shift+O");
  await expect(pane(page, "primary")).toHaveAttribute("data-pane-active", "true");

  await runMenuCommand(page, "View", "Mirror Folder to Other Pane", "Layout");
  await expect(currentFolder(page, "secondary")).toHaveText("other");
  await expect(currentFolder(page, "primary")).toHaveText("other");
});

test("Details follows the selection in whichever pane has focus", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await page
    .getByRole("navigation", { name: "Activity" })
    .getByRole("button", { name: "Details", exact: true })
    .click();
  const title = page.locator(".details-panel-title");

  await row(page, "secondary", "readme.md").click();
  await expect(title).toHaveText("readme.md");

  await row(page, "primary", "a.txt").click();
  await expect(title).toHaveText("a.txt");

  await row(page, "secondary", "readme.md").click();
  await expect(title).toHaveText("readme.md");
});
