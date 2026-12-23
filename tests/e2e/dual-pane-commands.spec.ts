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
    (window as any).__listings = listings;
    const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";
    const leafOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "selection_identities") {
        return args.paths.map((path: string) => {
          const item = listings[parentOf(path)]?.find((entry) => entry.name === leafOf(path));
          return item ? (window as any).__identities?.[path] ?? path : null;
        });
      }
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
      if (cmd === "read_file_preview") {
        return { kind: "text", content: `Preview of ${args.path}`, truncated: false };
      }
      if (cmd === "inspect_file_transfers") {
        return args.sourcePaths.map((sourcePath: string) => {
          const directory = args.targetDirectory;
          const name = leafOf(sourcePath);
          const incoming = listings[parentOf(sourcePath)]?.find((entry) => entry.name === name);
          const existing = listings[directory]?.find((entry) => entry.name === name);
          const targetPath = `${directory}/${name}`;
          return {
            expected: { source: sourcePath, directory, target: existing ? targetPath : null },
            conflict: existing ? {
              sourcePath, targetPath, sameFile: sourcePath === targetPath, overwriteBlocked: false,
              sourceSize: incoming?.size, sourceModified: 1700000000, sourceIsDir: incoming?.isDirectory,
              targetSize: existing.size, targetModified: null, targetIsDir: existing.isDirectory,
            } : null,
          };
        });
      }
      if (cmd === "execute_file_operation") {
        ((window as any).__transfers ??= []).push(args.operation);
        // Tests can hold an operation in flight to observe the status bar.
        if ((window as any).__holdOperations) {
          await new Promise((resolve) => ((window as any).__releaseOperations = resolve));
        }
        const operation = args?.operation;
        if (operation?.kind === "copy" || operation?.kind === "cut") {
          const source = operation.sourcePath as string;
          const targetDirectory = operation.targetDirectory as string;
          const sourceList = listings[parentOf(source)] ?? [];
          const entry = sourceList.find((candidate) => candidate.name === leafOf(source));
          if (!entry || !listings[targetDirectory]) {
            return { success: false, operation: operation.kind, sourcePath: source, targetPath: null, error: "not found" };
          }
          // Honors conflict policies like the backend; no policy means Keep both.
          let name = entry.name;
          const taken = (candidate: string) =>
            listings[targetDirectory].some((existing) => existing.name === candidate);
          if (taken(name)) {
            if (operation.conflictPolicy === "skip") {
              return { success: true, skipped: true, operation: operation.kind, sourcePath: source, targetPath: null, error: null };
            }
            if (operation.conflictPolicy === "overwrite") {
              listings[targetDirectory] = listings[targetDirectory].filter((existing) => existing.name !== name);
            } else {
              const dot = name.lastIndexOf(".");
              const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
              let index = 1;
              while (taken(`${base} (${index})${ext}`)) index += 1;
              name = `${base} (${index})${ext}`;
            }
          }
          listings[targetDirectory].push({ ...entry, name });
          if (operation.kind === "cut") {
            listings[parentOf(source)] = sourceList.filter((candidate) => candidate !== entry);
          }
          return {
            success: true,
            skipped: false,
            operation: operation.kind,
            sourcePath: source,
            targetPath: `${targetDirectory}/${name}`,
            error: null,
          };
        }
        return { success: false, operation: operation?.kind, sourcePath: null, targetPath: null, error: "unsupported" };
      }
      if (cmd === "compare_directories") {
        if ((window as any).__holdComparisons) {
          await new Promise((resolve) => ((window as any).__releaseComparisons = resolve));
        }
        const { leftPath, rightPath } = args.request;
        const left = listings[leftPath] ?? [];
        const right = listings[rightPath] ?? [];
        const names = [...new Set([...left, ...right].map((entry) => entry.name))].sort();
        const entries = names.map((name) => {
          const l = left.find((entry) => entry.name === name);
          const r = right.find((entry) => entry.name === name);
          const status = !r ? "leftOnly" : !l ? "rightOnly"
            : l.isDirectory !== r.isDirectory || l.size !== r.size ? "different" : "identical";
          return { name, status, isDirectory: Boolean((l ?? r)!.isDirectory), newer: status === "different" ? "left" : null };
        });
        return { leftPath, rightPath, entries, truncated: false };
      }
      if (cmd === "compare_files") {
        const size = (path: string) => listings[parentOf(path)]?.find((entry) => entry.name === leafOf(path))?.size;
        const identical = size(args.leftPath) === size(args.rightPath);
        return { identical, difference: identical ? null : "size" };
      }
      if (cmd === "cancel_directory_comparison") {
        (window as any).__cancelledComparisons = ((window as any).__cancelledComparisons ?? 0) + 1;
        return true;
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

test("Series 13 toolbar shows the focused source, count, direction and destination", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await page.setViewportSize({ width: 1536, height: 864 });
  const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
  const route = toolbar.getByRole("group", { name: "Transfer direction" });
  await row(page, "primary", "a.txt").click();
  await row(page, "primary", "b.txt").click({ modifiers: ["Shift"] });
  await expect(route).toContainText("2 selected");
  await expect(route.locator("strong")).toHaveText("project");
  await expect(route.getByTitle("/work/other")).toHaveText("other");
  await expect(route).toHaveAttribute("data-direction", "right");
  await row(page, "secondary", "readme.md").click();
  await expect(route.locator("strong")).toHaveText("other");
  await expect(route).toContainText("1 selected");
  await expect(route).toHaveAttribute("data-direction", "left");
  await page.getByTitle("Split horizontally").click();
  await expect(route).toHaveAttribute("data-direction", "up");
  await expect(toolbar.getByRole("button", { name: "Review selection" })).toHaveText("Review");
  const compare = toolbar.getByRole("button", { name: "Compare Folders" });
  await expect(compare).toHaveText("Compare");
  await compare.click();
  await expect(page.getByRole("dialog", { name: "Compare Folders" })).toBeVisible();
  await toolbar.getByRole("button", { name: "Exit comparison" }).click();
  await expect(page.locator("[data-compare]")).toHaveCount(0);
  await expect(compare).toBeVisible();
  for (const width of [1536, 960, 720]) {
    await page.setViewportSize({ width, height: 864 });
    await expect.poll(() => toolbar.evaluate((el) => {
      const split = el.querySelector(".main-toolbar-split-control")!;
      return Math.round(el.getBoundingClientRect().right - split.getBoundingClientRect().right);
    })).toBe(8);
    await expect.poll(() => toolbar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    await expect(route).toHaveCount(width >= 1100 ? 1 : 0);
    await expect(compare).toHaveCount(width >= 900 ? 1 : 0);
  }
});

test("Collect creates or adds references from the focused pane without reopening Library", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await page.setViewportSize({ width: 720, height: 480 });
  await page.locator('.activity-bar [aria-label="Library"]').click();
  const library = page.locator(".grid-right .library-view");
  const collect = page.getByRole("toolbar", { name: "Main toolbar" }).getByRole("button", { name: "Collect" });
  await expect(library).toBeVisible();
  await row(page, "primary", "a.txt").click();
  await collect.click();
  const dialog = page.getByRole("dialog", { name: "New Library" });
  await dialog.getByLabel("Library name").fill("Tiled");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(library.getByLabel("Active Library")).toContainText("Tiled");
  await page.locator('.activity-bar [aria-label="Library"]').click();
  await row(page, "secondary", "readme.md").click();
  await collect.click();
  await expect(page.getByLabel("In Library: Tiled")).toHaveCount(2);
  await expect(library).toHaveCount(0);
  await expect(row(page, "secondary", "readme.md")).toHaveClass(/selected/);
  await page.setViewportSize({ width: 1536, height: 864 });
  await expect(collect).toBeVisible();
  await expect(library).toHaveCount(0);
});

test("the status bar is global by default", async ({ page }) => {
  const statusBar = page.locator(".status-bar");
  // Profile and file operations on the left; Go to Anything and the bell on the right.
  await expect(statusBar.locator(".status-item")).toHaveCount(4);
  await expect(statusBar).toContainText("No file operations");
  await expect(statusBar).not.toContainText("Idle");
  await expect(statusBar).not.toContainText("selected");

  await statusBar.getByRole("button", { name: /Go to/ }).click();
  await expect(page.getByRole("combobox", { name: "Go to Anything" })).toBeFocused();
  await page.keyboard.press("Escape");

  await statusBar.getByRole("button", { name: "Activity History" }).click();
  await expect(page.locator(".grid-bottom")).not.toHaveClass(/is-closed/);
});

test("a tiled vertical split keeps the most recently opened side and restores both on widening", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.getByTitle("Split vertically").click();
  await expect(currentFolder(page, "secondary")).toHaveText("project");
  await page.locator('.activity-bar [aria-label="Preview"]').click();
  const width = () => pane(page, "primary").evaluate((el) => el.clientWidth);
  await expect.poll(width).toBe(437);
  const stored = () => page.evaluate(() => localStorage.getItem("tycho:panel-state"));
  const requested = await stored();
  await page.setViewportSize({ width: 960, height: 864 });
  await expect.poll(width).toBe(320);
  await expect(page.locator(".grid-right .preview-panel")).toBeVisible();
  const explorer = page.locator('.activity-bar [aria-label="Explorer"]');
  await explorer.click();
  await expect(page.locator(".grid-left .panel")).toBeVisible();
  await expect(page.locator(".grid-right .panel")).toHaveCount(0);
  await page.keyboard.press("Control+Alt+b");
  await expect(page.locator(".grid-left .panel")).toHaveCount(0);
  await expect(page.locator(".grid-right .preview-panel")).toBeVisible();
  await expect.poll(width).toBe(320);
  await page.keyboard.press("Escape");
  await expect(page.locator(".grid-right .preview-panel")).toBeVisible();
  expect(await stored()).toBe(requested);
  await page.setViewportSize({ width: 1536, height: 864 });
  await expect.poll(width).toBe(437);
  await expect(page.locator(".grid-right .panel")).toBeVisible();
});

test("Explorer stays open on Escape but an explicit collapse survives widening", async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 720 });
  await page.getByTitle("Split vertically").click();
  const icon = page.locator('.activity-bar [aria-label="Explorer"]');
  await expect(icon).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(icon).toHaveAttribute("aria-pressed", "true");
  await page.locator(".grid-left").getByRole("button", { name: "Collapse panel" }).click();
  await page.setViewportSize({ width: 1536, height: 864 });
  await expect.poll(() => pane(page, "primary").evaluate((el) => el.clientWidth)).toBe(727);
  await expect(page.locator(".grid-left .panel")).toHaveCount(0);
  await icon.click();
  await expect(page.locator(".grid-left .panel")).toBeVisible();
});

test("Library uses the ordinary Secondary dock down to the minimum width", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.getByTitle("Split vertically").click();
  await page.locator('.activity-bar [aria-label="Preview"]').click();
  const library = page.locator('.activity-bar [aria-label="Library"]');
  await expect(library).toHaveAttribute("aria-pressed", "false");
  await runMenuCommand(page, "View", "Toggle Library Panel");
  await expect(library).toHaveAttribute("aria-pressed", "true");
  for (const [width, expected] of [[960, 320], [768, 253], [720, 229]]) {
    await page.setViewportSize({ width, height: 480 });
    await expect.poll(() => pane(page, "primary").evaluate((el) => el.clientWidth)).toBe(expected);
    await expect(page.locator(".grid-right .library-view")).toBeVisible();
    await expect(page.locator(".library-strip")).toHaveCount(0);
  }
  await page.keyboard.press("Escape");
  await expect(library).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 1536, height: 864 });
  await expect(page.locator(".grid-right .library-view")).toBeVisible();
  await library.click();
  await expect(page.locator(".grid-right .panel")).toHaveCount(0);
  await expect(page.locator('.activity-bar [aria-label="Preview"]')).not.toHaveClass(/is-active/);
});

test("the status bar shows a file operation while it runs", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await row(page, "primary", "a.txt").click();
  await page.evaluate(() => ((window as any).__holdOperations = true));
  await runMenuCommand(page, "Edit", "Copy To...");
  await page.getByRole("dialog", { name: "Copy To" }).getByRole("button", { name: "Copy", exact: true }).click();

  const operations = page.locator(".status-bar .status-item-operations");
  await expect(operations).toHaveText("Copying…");
  await page.evaluate(() => {
    (window as any).__holdOperations = false;
    (window as any).__releaseOperations?.();
  });
  await expect(operations).toHaveText("No file operations");
  await expect(row(page, "secondary", "a.txt")).toBeVisible();
});

test("Restore selection stays on the source tab and skips moved or replaced items", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  const a = row(page, "primary", "a.txt");
  const b = row(page, "primary", "b.txt");
  await a.click();
  await runMenuCommand(page, "Edit", "Copy To...");
  await page.getByRole("dialog", { name: "Copy To" }).getByLabel("Destination folder").press("Enter");
  await expect(row(page, "secondary", "a.txt")).toBeVisible();
  await a.click();
  await b.click({ modifiers: ["Shift"] });
  await runMenuCommand(page, "Edit", "Move To...");
  const move = page.getByRole("dialog", { name: "Move To" });
  await move.locator(".transfer-dialog-choice", { hasText: "Skip" }).click();
  await move.getByLabel("Destination folder").press("Enter");
  await expect(b).toHaveCount(0);
  await expect(row(page, "secondary", "b.txt")).toBeVisible();
  await row(page, "primary", "src").click();
  await runMenuCommand(page, "Edit", "Copy To...");
  await page.keyboard.press("Escape");
  await runMenuCommand(page, "Selection", "Restore selection");
  await expect(a).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(/Restored 1 of 2.*1 missing/)).toBeVisible();
  await page.evaluate(() => {
    (window as any).__identities = { "/work/project/a.txt": "replacement" };
  });
  await runMenuCommand(page, "Selection", "Restore selection");
  await expect(page.getByText(/Restored 0 of 2.*2 missing/)).toBeVisible();
  await expect(a).toHaveAttribute("aria-selected", "false");
  await expect(currentFolder(page, "primary")).toHaveText("project");
  await expect(row(page, "secondary", "b.txt")).toBeVisible();
});

test("Restore selection remaps Commander marks and the independent cursor after sorting and filtering", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  const primary = pane(page, "primary");
  const a = row(page, "primary", "a.txt");
  const b = row(page, "primary", "b.txt");
  await a.click();
  await page.keyboard.press("Control+,");
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("button", { name: "Keyboard", exact: true }).click();
  await settings.getByRole("radiogroup", { name: "Keymap" }).getByText("Commander").click();
  await page.keyboard.press("Escape");
  await a.click();
  await page.keyboard.press("ArrowDown");
  await expect(b).toHaveAttribute("data-cursor", "true");
  await page.keyboard.press("F5");
  await page.getByRole("dialog", { name: "Copy To" }).getByLabel("Destination folder").press("Enter");
  await expect(row(page, "secondary", "a.txt")).toBeVisible();
  await primary.locator(".file-list-column-btn").filter({ hasText: "Name" }).click();
  await expect(primary.locator(".file-list-sort-arrow")).toHaveText("↓");
  await runMenuCommand(page, "Selection", "Restore selection");
  await expect(a).toHaveAttribute("aria-selected", "true");
  await expect(b).toHaveAttribute("data-cursor", "true");
  await expect(b).toHaveAttribute("aria-selected", "false");
  await primary.getByRole("button", { name: "More presentation options" }).click();
  await primary.getByRole("searchbox", { name: "Filter file list" }).fill("b.txt");
  await page.keyboard.press("Escape");
  await expect(a).toHaveCount(0);
  await runMenuCommand(page, "Selection", "Restore selection");
  await expect(page.getByText(/Restored 0 of 1.*1 filtered/)).toBeVisible();
  await expect(b).toHaveAttribute("aria-selected", "false");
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

test("Copy To lists the sources and applies a preset conflict choice", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await row(page, "primary", "a.txt").click();
  await row(page, "primary", "b.txt").click({ modifiers: ["Shift"] });

  await runMenuCommand(page, "Edit", "Copy To...");
  const dialog = page.getByRole("dialog", { name: "Copy To" });
  await expect(dialog).toContainText("Copy 2 items from /work/project");
  await expect(dialog.locator(".transfer-dialog-chip")).toHaveText(["a.txt", "b.txt"]);
  await expect(dialog).toContainText("3.0 KB");
  await expect(dialog.getByRole("radio", { name: "Ask each time" })).toBeChecked();
  await expect(dialog.getByRole("button", { name: "Queue (MVP4)" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(row(page, "secondary", "a.txt")).toBeVisible();

  // The names now exist: Skip copies nothing and never asks.
  await row(page, "primary", "a.txt").click();
  await runMenuCommand(page, "Edit", "Copy To...");
  await dialog.locator(".transfer-dialog-choice", { hasText: "Skip" }).click();
  await expect(dialog.getByRole("radio", { name: "Skip" })).toBeChecked();
  await dialog.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Resolve name conflicts" })).toHaveCount(0);
  await expect(pane(page, "secondary").locator("tbody [data-file-entry]")).toHaveCount(3);

  // Keep both adds a renamed copy.
  await runMenuCommand(page, "Edit", "Copy To...");
  await dialog.locator(".transfer-dialog-choice", { hasText: "Keep both" }).click();
  await dialog.getByLabel("Destination folder").press("Enter");
  await expect(row(page, "secondary", "a (1).txt")).toBeVisible();
});

test("Copy To with Ask each time asks about names in a folder no pane shows", async ({
  page,
}) => {
  await row(page, "primary", "a.txt").click();
  await runMenuCommand(page, "Edit", "Copy To...");
  const dialog = page.getByRole("dialog", { name: "Copy To" });
  const destination = dialog.getByLabel("Destination folder");
  await destination.fill("/work/project/src");
  await destination.press("Enter");
  await expect(dialog).toBeHidden();

  await runMenuCommand(page, "Edit", "Copy To...");
  await destination.fill("/work/project/src");
  await destination.press("Enter");
  const conflicts = page.getByRole("dialog", { name: "Resolve name conflicts" });
  await expect(conflicts).toContainText('"a.txt" already exists');
  await conflicts.getByRole("button", { name: "Cancel" }).click();
});

test("Tab completes the Copy To destination only after typing", async ({ page }) => {
  await row(page, "primary", "a.txt").click();
  await runMenuCommand(page, "Edit", "Copy To...");
  const dialog = page.getByRole("dialog", { name: "Copy To" });
  const destination = dialog.getByLabel("Destination folder");
  await expect(destination).toBeFocused();

  // Untouched, Tab moves focus as usual.
  await page.keyboard.press("Tab");
  await expect(destination).not.toBeFocused();

  await destination.fill("");
  await destination.pressSequentially("/work/ot");
  await page.keyboard.press("Tab");
  await expect(destination).toHaveValue("/work/other");
  await expect(destination).toBeFocused();
});

test("Ask stages mixed pair decisions, including Escape before any writes", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await page.evaluate(() => {
    (window as any).__listings["/work/other"].push(
      { name: "a.txt", size: 50, isDirectory: false },
      { name: "b.txt", size: 51, isDirectory: false },
    );
  });
  const review = page.getByRole("dialog", { name: "Resolve name conflicts" });
  const start = async () => {
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Shift"] });
    await runMenuCommand(page, "Edit", "Move To...");
    await page.getByRole("dialog", { name: "Move To" }).getByLabel("Destination folder").press("Enter");
    await expect(review).toContainText("Name conflict 1 of 2");
    await expect(review).toContainText("Preview of /work/project/a.txt");
    await expect(review).toContainText("Preview of /work/other/a.txt");
    await expect(review).toContainText("Date unknown");
    await expect(review.getByRole("checkbox")).not.toBeChecked();
  };
  await start();
  await review.getByRole("button", { name: "Overwrite" }).click();
  await expect(review).toContainText("Name conflict 2 of 2");
  await page.keyboard.press("Escape");
  await expect(review).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as any).__transfers ?? [])).toEqual([]);

  await start();
  await review.getByRole("button", { name: "Skip" }).click();
  await expect(review).toContainText("Preview of /work/project/b.txt");
  await review.getByRole("button", { name: "Overwrite" }).click();
  await expect(row(page, "primary", "b.txt")).toHaveCount(0);
  await expect(row(page, "primary", "a.txt")).toBeVisible();
  expect(await page.evaluate(() => (window as any).__transfers)).toMatchObject([
    { kind: "cut", conflictPolicy: "skip", expected: { target: "/work/other/a.txt" } },
    { kind: "cut", conflictPolicy: "overwrite", expected: { target: "/work/other/b.txt" } },
  ]);
});

test("Apply to remaining belongs to one directional batch only", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  await page.evaluate(() => {
    (window as any).__listings["/work/other"].push(
      { name: "a.txt", size: 10, isDirectory: false },
      { name: "b.txt", size: 20, isDirectory: false },
    );
  });
  const review = page.getByRole("dialog", { name: "Resolve name conflicts" });
  const start = async () => {
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Shift"] });
    await page.locator('[data-command="panes.copyForward"]').first().click();
    await expect(review.getByRole("checkbox")).not.toBeChecked();
  };
  await start();
  await review.getByRole("checkbox").press("Space");
  await review.getByRole("button", { name: "Keep Both" }).press("Enter");
  await expect(row(page, "secondary", "a (1).txt")).toBeVisible();
  await expect(row(page, "secondary", "b (1).txt")).toBeVisible();
  await start();
  await page.keyboard.press("Escape");
  await expect(review).toBeHidden();
  expect(await page.evaluate(() => (window as any).__transfers.length)).toBe(2);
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

  await page.keyboard.press("F6");
  await expect(pane(page, "secondary")).toHaveAttribute("data-pane-active", "true");
  await expect(pane(page, "secondary")).toBeFocused();
  await page.keyboard.press("F6");
  await expect(pane(page, "primary")).toHaveAttribute("data-pane-active", "true");

  await runMenuCommand(page, "View", "Mirror Folder to Other Pane", "Layout");
  await expect(currentFolder(page, "secondary")).toHaveText("other");
  await expect(currentFolder(page, "primary")).toHaveText("other");
});

test("Details follows the selection in whichever pane has focus", async ({ page }) => {
  await splitWithSecondaryAtOther(page);
  // Keep Details pinned, rather than opening it over the second list.
  await page.setViewportSize({ width: 1536, height: 864 });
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

test.describe("Pane Action Bar (R22)", () => {
  const bar = (page: Page) => page.getByRole("toolbar", { name: "Pane actions" });

  test("replaces the splitter, follows the split, and can be hidden", async ({ page }) => {
    await expect(bar(page)).toHaveCount(0);
    await page.getByTitle("Split vertically").click();
    await expect(bar(page)).toHaveAttribute("aria-orientation", "vertical");
    await page.getByTitle("Split horizontally").click();
    await expect(bar(page)).toHaveAttribute("aria-orientation", "horizontal");

    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+,");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("button", { name: "Pane Action Bar", exact: true }).click();
    await settings.getByText("Show the pane action bar in split view").click();
    await page.keyboard.press("Escape");
    await expect(bar(page)).toHaveCount(0);
    await expect(page.locator(".splitter")).toBeVisible();
  });

  test("arrow buttons move in their direction whatever pane has focus", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    await expect(pane(page, "secondary")).toHaveAttribute("data-pane-active", "true");

    const copy = bar(page).getByRole("button", { name: /^Copy 1 item to other →/ });
    await copy.focus();
    await expect(page.locator(".status-transfer-hint")).toContainText("Copy 1 item to other →");
    await copy.click();
    await expect(row(page, "secondary", "a.txt")).toBeVisible();
    await expect(row(page, "primary", "a.txt")).toBeVisible();

    await row(page, "secondary", "readme.md").click();
    await bar(page).getByRole("button", { name: /^Move 1 item to project ←/ }).click();
    await expect(row(page, "primary", "readme.md")).toBeVisible();
    await expect(row(page, "secondary", "readme.md")).toHaveCount(0);
  });

  test("the status bar can exit comparison directly while the summary is closed", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await bar(page).getByRole("button", { name: "Compare Folders", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Compare Folders" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator(".status-bar").getByRole("button", { name: "Exit comparison" }).click();
    await expect(page.locator("[data-compare]")).toHaveCount(0);
  });

  test("Compare Folders marks all four states, hides identical, and clears on navigation", async ({
    page,
  }) => {
    await page.evaluate(() =>
      (window as any).__listings["/work/other"].push({ name: "b.txt", isDirectory: false, size: 100 }),
    );
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "a.txt").click();
    await bar(page).getByRole("button", { name: /^Copy 1 item to other →/ }).click();
    await expect(row(page, "secondary", "a.txt")).toBeVisible();

    await bar(page).getByRole("button", { name: "Compare Folders", exact: true }).click();
    const summary = page.getByRole("dialog", { name: "Compare Folders" });
    await expect(summary).toContainText("Only on the left");
    await expect(row(page, "primary", "a.txt")).toHaveAttribute("data-compare", "identical");
    await expect(row(page, "secondary", "a.txt")).toHaveAttribute("data-compare", "identical");
    await expect(row(page, "primary", "b.txt")).toHaveAttribute("data-compare", "different");
    await expect(row(page, "secondary", "b.txt")).toHaveAttribute("data-compare", "different");
    await expect(row(page, "primary", "src")).toHaveAttribute("data-compare", "leftOnly");
    await expect(row(page, "secondary", "readme.md")).toHaveAttribute("data-compare", "rightOnly");
    await expect(page.locator(".status-bar")).toContainText("Compared 4 items · 3 differ");

    await summary.getByText("Hide identical items").click();
    await expect(row(page, "primary", "a.txt")).toBeHidden();
    await expect(row(page, "secondary", "a.txt")).toBeHidden();
    await expect(row(page, "primary", "b.txt")).toBeVisible();

    await summary.getByRole("button", { name: "Select differences" }).click();
    await expect(pane(page, "primary").locator("tbody [data-file-entry].selected")).toHaveCount(2);
    await expect(pane(page, "secondary").locator("tbody [data-file-entry].selected")).toHaveCount(2);

    await page.keyboard.press("Escape");
    await expect(summary).toHaveCount(0);
    await row(page, "secondary", "readme.md").click();
    await page.keyboard.press("Backspace");
    await expect(currentFolder(page, "secondary")).toHaveText("work");
    await expect(row(page, "primary", "a.txt")).toBeVisible();
    await expect(row(page, "primary", "b.txt")).not.toHaveAttribute("data-compare", /.+/);
  });

  test("Exit comparison restores both panes without changing folders or selection", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "a.txt").click();
    await bar(page).getByRole("button", { name: /^Copy 1 item to other →/ }).click();
    await expect(row(page, "secondary", "a.txt")).toBeVisible();
    await row(page, "primary", "b.txt").click();

    const compare = bar(page).getByRole("button", { name: "Compare Folders", exact: true });
    const summary = page.getByRole("dialog", { name: "Compare Folders" });
    const status = page.getByRole("button", { name: /^Compared \d+ items/ });
    await compare.click();
    await summary.getByLabel("Hide identical items").check();
    await expect(row(page, "primary", "a.txt")).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(summary).toHaveCount(0);
    await status.click();
    await summary.getByRole("button", { name: "Exit comparison" }).click();

    await expect(summary).toHaveCount(0);
    await expect(status).toHaveCount(0);
    await expect(compare).not.toHaveClass(/is-active/);
    await expect(page.locator("[data-compare]")).toHaveCount(0);
    await expect(row(page, "primary", "a.txt")).toBeVisible();
    await expect(row(page, "secondary", "a.txt")).toBeVisible();
    await expect(row(page, "primary", "b.txt")).toHaveAttribute("aria-selected", "true");
    await expect(currentFolder(page, "primary")).toHaveText("project");
    await expect(currentFolder(page, "secondary")).toHaveText("other");

    await compare.click();
    await expect(summary.getByLabel("Hide identical items")).not.toBeChecked();
    await expect(status).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+Shift+P");
    await page.locator(".command-palette-input").fill(">Exit Folder Comparison");
    await page.keyboard.press("Enter");
    await expect(status).toHaveCount(0);
    await expect(page.locator("[data-compare]")).toHaveCount(0);
  });

  test("Exit comparison stays reachable in a short horizontal split", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 480 });
    await page.getByTitle("Split horizontally").click();
    await bar(page).getByRole("button", { name: "Compare Folders", exact: true }).click();
    const summary = page.getByRole("dialog", { name: "Compare Folders" });
    const exit = summary.getByRole("button", { name: "Exit comparison" });
    await expect(exit).toBeInViewport({ ratio: 1 });
    await exit.click();
    await expect(summary).toHaveCount(0);
  });

  test("Copy newer copies the files and the comparison refreshes", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await bar(page).getByRole("button", { name: "Compare Folders", exact: true }).click();
    const summary = page.getByRole("dialog", { name: "Compare Folders" });
    await expect(page.locator(".status-bar")).toContainText("Compared 4 items · 4 differ");

    await summary.getByRole("button", { name: "Copy newer →" }).click();
    await expect(row(page, "secondary", "a.txt")).toBeVisible();
    await expect(row(page, "secondary", "b.txt")).toBeVisible();
    // Folders are not copied.
    await expect(row(page, "secondary", "src")).toHaveCount(0);
    await expect(row(page, "primary", "a.txt")).toHaveAttribute("data-compare", "identical");
    await expect(row(page, "secondary", "b.txt")).toHaveAttribute("data-compare", "identical");
    await expect(row(page, "primary", "src")).toHaveAttribute("data-compare", "leftOnly");
    await expect(page.locator(".status-bar")).toContainText("Compared 4 items · 2 differ");
    await expect(summary).toBeVisible();
  });

  test("Settings reorders and disables the bar's buttons", async ({ page }) => {
    await page.getByTitle("Split vertically").click();
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Control+,");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("button", { name: "Pane Action Bar", exact: true }).click();
    const moveUp = settings.getByRole("button", { name: "Move command.panes.compareFolders up" });
    await moveUp.click();
    await moveUp.click();
    await settings.getByRole("treeitem").filter({ hasText: "Swap Panes" }).click();
    await settings.getByRole("checkbox", { name: "Enabled" }).uncheck();
    await settings.getByRole("button", { name: "Apply Item Changes" }).click();
    await page.keyboard.press("Escape");
    await expect(settings).toHaveCount(0);

    const commands = await bar(page).locator("[data-command]").evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute("data-command")),
    );
    expect(commands.slice(4, 7)).toEqual(["view.swapPanes", "panes.compareFolders", "view.mirrorPane"]);
    await expect(bar(page).locator('[data-command="view.swapPanes"]')).toBeDisabled();
    await expect(bar(page).locator('[data-command="view.swapPanes"]')).toHaveAttribute(
      "title",
      "Swap Panes: Disabled in Pane Action Bar settings.",
    );
  });

  test("keyboard keeps a tab stop on the bar and More opens Customize", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "a.txt").click();
    const copyForward = bar(page).locator('[data-command="panes.copyForward"]');
    const more = bar(page).getByRole("button", { name: "More pane actions" });
    await copyForward.focus();
    await page.keyboard.press("End");
    await expect(more).toBeFocused();
    await page.keyboard.press("Home");
    await expect(copyForward).toBeFocused();

    // Clearing the selection disables the remembered stop; the next enabled button takes over.
    await row(page, "primary", "a.txt").click();
    await page.keyboard.press("Escape");
    await expect(copyForward).toBeDisabled();
    await expect(bar(page).locator('[data-command="view.swapPanes"]')).toHaveAttribute("tabindex", "0");

    await more.click();
    await page.getByRole("menuitem", { name: /^Customize/ }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(
      settings.getByRole("button", { name: "Pane Action Bar", exact: true }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("a running comparison shows progress and can be cancelled", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await page.evaluate(() => ((window as any).__holdComparisons = true));
    await bar(page).getByRole("button", { name: "Compare Folders", exact: true }).click();
    const summary = page.getByRole("dialog", { name: "Compare Folders" });
    await expect(summary.getByRole("status")).toContainText("Comparing…");
    await summary.getByRole("button", { name: "Cancel" }).click();
    await expect(summary).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__cancelledComparisons)).toBe(1);

    // The cancelled run's late result is discarded.
    await page.evaluate(async () => {
      (window as any).__releaseComparisons();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await expect(row(page, "primary", "a.txt")).not.toHaveAttribute("data-compare", /.+/);
    await expect(page.locator(".status-bar")).not.toContainText("Compared");
  });

  test("Compare Files needs one file per pane and reports the result", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    const compareFiles = bar(page).getByRole("button", { name: /^Compare Files/ });
    await expect(compareFiles).toBeDisabled();
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    await compareFiles.click();
    await expect(page.getByLabel("Notifications")).toContainText("The files differ in size.");
  });
});
