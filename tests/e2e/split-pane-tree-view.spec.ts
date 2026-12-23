import { expect, test, type Page } from "@playwright/test";

/**
 * Tree View parity for the split-pane secondary view (SplitPaneView.tsx):
 * functional expand/collapse with lazily-loaded children, metadata columns
 * matching List view, and arrow-key navigation — mirroring the primary
 * pane's Tree View fix in FileListView.tsx.
 */
async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tycho:workspace-state",
      JSON.stringify({
        version: 1,
        openPaths: ["/"],
        activePath: "/",
        selectedPath: "/",
      }),
    );

    const rootEntries = [
      { name: "cherry", path: "/cherry", isDirectory: true, size: 0, modified: 3 },
    ];
    const cherryEntries = [
      { name: "inside.txt", path: "/cherry/inside.txt", isDirectory: false, size: 8, modified: 5 },
      { name: "vault", path: "/cherry/vault", isDirectory: true, size: 0, modified: 9 },
    ];
    const vaultEntries = [
      { name: "treasure.txt", path: "/cherry/vault/treasure.txt", isDirectory: false, size: 3, modified: 10 },
    ];

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return { name: "root", path: rootPath, isDirectory: true, children: [] };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        if (path === "/") return { path, entries: rootEntries };
        if (path === "/cherry") return { path, entries: cherryEntries };
        if (path === "/cherry/vault") return { path, entries: vaultEntries };
        return { path, entries: [] };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

/** Opens the split view and navigates the secondary pane into "/cherry" so
 * its breadcrumb (and thus the List/Tree/Icon/Grid view-mode buttons,
 * which only render for a non-root path) becomes visible. */
async function openSecondaryPaneInCherry(page: Page) {
  await page.locator('[title="Split vertically"]').click();
  const secondary = page.locator('[data-pane="secondary"]');
  await secondary.locator(".file-list-row", { hasText: "cherry" }).dblclick();
  await expect(secondary.locator(".file-list-breadcrumb")).toBeVisible();
  return secondary;
}

async function revealPresentationControl(
  pane: ReturnType<Page["locator"]>,
  name: string,
) {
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

test("split-pane secondary view: Tree groups safely expand directories and show metadata columns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await installMockTauri(page);
  await page.goto("/");

  const secondary = await openSecondaryPaneInCherry(page);
  await (await revealPresentationControl(secondary, "Tree")).click();

  const rootGroups = secondary.locator(
    '.content-tree-group-row[data-tree-depth="0"]',
  );
  await expect(rootGroups).toHaveCount(2);
  await expect(secondary.locator('table[aria-label="File tree"]')).toBeVisible();
  await expect(rootGroups.nth(0)).toContainText("Directories1");
  await expect(rootGroups.nth(1)).toContainText("Files1");
  await expect(rootGroups.nth(0)).toHaveAttribute(
    "aria-label",
    "Directories: 1 item",
  );
  await expect(rootGroups.nth(0)).not.toHaveAttribute("data-file-entry", "");
  await rootGroups.nth(0).dispatchEvent("contextmenu", {
    clientX: 640,
    clientY: 260,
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

  await expect(
    secondary.locator(".file-list-header-row .file-list-column-type"),
  ).toBeVisible();
  await expect(
    secondary.locator(".file-list-header-row .file-list-column-modified"),
  ).toBeVisible();
  await expect(
    secondary.locator(".file-list-header-row .file-list-column-size"),
  ).toBeVisible();

  const vaultRow = secondary.locator(".file-list-row", { hasText: "vault" });
  await expect(vaultRow.locator(".file-list-cell-type")).toContainText(
    "Folder",
  );

  const treasureRow = secondary.locator(".file-list-row", {
    hasText: "treasure.txt",
  });
  await expect(treasureRow).toHaveCount(0);

  await expect(vaultRow).toHaveAttribute("aria-level", "2");
  await expect(vaultRow).toHaveAttribute("aria-expanded", "false");
  await vaultRow.getByRole("button", { name: "Expand vault" }).click();
  await expect(
    vaultRow.getByRole("button", { name: "Collapse vault" }),
  ).toHaveAttribute("aria-expanded", "true");
  const treeStatus = secondary.locator("[data-tree-announcement]");
  await expect(treeStatus).toHaveText("Expanded vault");
  await expect(treasureRow).toBeVisible();
  const nestedGroups = secondary.locator(
    '.content-tree-group-row[data-tree-depth="2"]',
  );
  await expect(nestedGroups).toHaveCount(2);
  await expect(nestedGroups.nth(0)).toContainText("Directories0");
  await expect(nestedGroups.nth(1)).toContainText("Files1");

  await vaultRow.getByRole("button", { name: "Collapse vault" }).click();
  await expect(treasureRow).toHaveCount(0);
  await expect(treeStatus).toHaveText("Collapsed vault");
});

test("split-pane secondary view: tree view arrow keys move selection and expand/collapse", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  const secondary = await openSecondaryPaneInCherry(page);
  await (await revealPresentationControl(secondary, "Tree")).click();

  const insideRow = secondary.locator(".file-list-row", {
    hasText: "inside.txt",
  });
  const vaultRow = secondary.locator(".file-list-row", { hasText: "vault" });
  const treasureRow = secondary.locator(".file-list-row", {
    hasText: "treasure.txt",
  });
  const treeStatus = secondary.locator("[data-tree-announcement]");

  await insideRow.click();
  await expect(insideRow).toHaveClass(/selected/);

  await page.keyboard.press("ArrowUp");
  await expect(vaultRow).toHaveClass(/selected/);

  await expect(treasureRow).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(treasureRow).toBeVisible();
  await expect(treeStatus).toHaveText("Expanded vault");
  // No-op: already expanded.
  await page.keyboard.press("ArrowRight");
  await expect(treasureRow).toBeVisible();

  await page.keyboard.press("ArrowDown");
  await expect(treasureRow).toHaveClass(/selected/);
  await expect(treeStatus).toHaveText("Selected treasure.txt");

  // Left on a file does nothing.
  await page.keyboard.press("ArrowLeft");
  await expect(treasureRow).toBeVisible();
  await expect(treasureRow).toHaveClass(/selected/);

  await page.keyboard.press("ArrowUp");
  await expect(vaultRow).toHaveClass(/selected/);

  await page.keyboard.press("ArrowLeft");
  await expect(treasureRow).toHaveCount(0);
  await expect(treeStatus).toHaveText("Collapsed vault");
  // No-op: already collapsed.
  await page.keyboard.press("ArrowLeft");
  await expect(treasureRow).toHaveCount(0);
  await expect(vaultRow).toHaveClass(/selected/);
});
