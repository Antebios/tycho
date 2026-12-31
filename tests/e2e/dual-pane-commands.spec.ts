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
      if (cmd === "prepare_comparison_folders") {
        if (!(args.leftPath in listings && args.rightPath in listings)) throw "Unavailable comparison folder";
        return [args.leftPath, args.rightPath];
      }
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
        if (path === "/work/project" && location.search === "?patch" && !listings[path].some(e => e.name === "change.patch")) {
          listings[path].push({ name: "change.patch", isDirectory: false, size: 302 });
        }
        if (path === (window as any).__failedFolder) throw "No longer accessible";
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
      if (cmd === "find_comparison_counterpart") {
        const path = `${args.directory}/${leafOf(args.source)}`;
        return listings[args.directory]?.some(entry => entry.name === leafOf(path))
          ? { kind: "match", path } : { kind: "missing" };
      }
      if (cmd === "plugin:dialog|open") {
        return (window as any).__pickedFiles?.shift() ?? null;
      }
      if (cmd === "compare_files") {
        (window as any).__quickPaths = [args.leftPath, args.rightPath];
        const size = (path: string) => listings[parentOf(path)]?.find((entry) => entry.name === leafOf(path))?.size;
        const identical = size(args.leftPath) === size(args.rightPath);
        return { identical, difference: identical ? null : "size" };
      }
      if (cmd === "view_patch_file") {
        if (args.path !== "/work/project/change.patch") throw "invalidPatch";
        const lines = ["--- a/one", "+++ b/one", "@@ -1 +1 @@", "-old", "+new",
          "--- a/two", "+++ b/two", "@@ -0,0 +1 @@", "+<script>not markup</script>"];
        return { kind: "patch", result: { lines, encoding: "UTF-8", bom: false, eol: "LF", finalNewline: true, lossy: false } };
      }
      if (cmd === "compare_visual_files") {
        const { leftPath, rightPath, rules, mode, align, table } = args.request;
        (window as any).__comparedPaths = [leftPath, rightPath];
        if (leftPath === "/work/project/b.txt") throw "tooLarge";
        if (mode === "picture") {
          const src = document.createElement("canvas").toDataURL();
          const info = { width: 2048, height: 4, hasAlpha: true, format: "PNG" };
          return { kind: "picture", result: {
            byteIdentical: false, left: info, right: info, scaled: true, previews: [src, src, src],
            counts: { important: 1, unimportant: 0, same: 8191, leftOrphan: 0, rightOrphan: 0 },
          } };
        }
        const binary = (window as typeof window & { binaryPair?: boolean }).binaryPair;
        if (mode === "text" && binary) throw "unsupported";
        if (mode === "table" || (mode === "auto" && (window as typeof window & { tablePair?: boolean }).tablePair)) {
          const left = [["1", "50"]];
          const right = [["1", "55"]];
          const swap = leftPath.endsWith("readme.md");
          const delimiter = table.delimiter === "semicolon" ? ";" : ",";
          const keyed = table.keys.includes(1);
          return { kind: "table", result: {
            byteIdentical: false, lossy: false, rightHeader: table.header ? ["ID", "Cost"] : [],
            rightDelimiter: table.delimiter === "auto" ? "\t" : delimiter,
            data: {
              header: table.header ? ["ID", "Price"] : [], columns: 2, delimiter,
              left: swap ? right : left, right: swap ? left : right,
              rows: keyed ? [{ l: 0, k: "left" }, { r: 0, k: "right" }] : [{ l: 0, r: 0, k: "changed", cells: [1] }],
            },
          } };
        }
        if (mode === "hex" || (mode === "auto" && binary)) {
          const swap = leftPath.endsWith("readme.md");
          const a = btoa("A\0B");
          const b = btoa("A\xff\0B");
          return {
            kind: "hex",
            result: {
              byteIdentical: false, leftBase64: swap ? b : a, rightBase64: swap ? a : b,
              alignment: {
                leftSize: swap ? 4 : 3, rightSize: swap ? 3 : 4, align,
                map: [[0, 1], [swap ? 1 : 2, 1], [0, 2]],
                counts: swap ? [3, 1, 0, 0] : [3, 0, 1, 0],
              },
            },
          };
        }
        const strict = rules === "strict";
        const side = { encoding: "UTF-8", eol: "LF", bom: false, finalNewline: true, lossy: false };
        const result = {
          left: { ...side, lines: ["Hello", "same", "old"] },
          right: { ...side, lines: ["hello", "same", "new"] },
          byteIdentical: false,
          diff: {
            identical: false, sameLines: 1, important: strict ? 2 : 1, unimportant: strict ? 0 : 1,
            rows: [
              { l: 0, r: 0, k: strict ? "changed" : "unimportant", h: 0, ls: [[0, 5]], rs: [[0, 5]] },
              { l: 1, r: 1, k: "same" },
              { l: 2, r: 2, k: "changed", h: 1, ls: [[0, 3]], rs: [[0, 3]] },
            ],
            hunks: [{ start: 0, end: 1, important: strict }, { start: 2, end: 3, important: true }],
          },
        };
        return { kind: "text", result };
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
    await settings.getByRole("button", { name: "Toolbars", exact: true }).click();
    await settings.getByRole("tab", { name: "Pane" }).click();
    await settings.getByText("Show the pane action bar in split view").click();
    await settings.getByRole("button", { name: "Apply", exact:true }).click();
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
    await settings.getByRole("button", { name: "Toolbars", exact: true }).click();
    await settings.getByRole("tab", { name: "Pane" }).click();
    const moveUp = settings.getByRole("button", { name: "Move Compare Folders up" });
    await moveUp.click();
    await moveUp.click();
    await settings.getByRole("treeitem").filter({ hasText: "Swap Panes" }).click();
    await settings.getByRole("checkbox", { name: "Enabled" }).uncheck();
    await settings.getByRole("button", { name: "Apply", exact:true }).click();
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
      settings.getByRole("tab", { name: "Pane", exact:true }),
    ).toHaveAttribute("aria-selected", "true");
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

  test("Workspace buttons can be assigned without a selection and pick files in the requested format", async ({ page }) => {
    await page.setViewportSize({ width: 1800, height: 900 });
    await row(page, "primary", "a.txt").focus();
    await page.keyboard.press("Control+,");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("button", { name: "Toolbars" }).click();
    await settings.getByRole("tab", { name: "Workspace" }).click();
    await settings.getByLabel("Show workspace toolbar row").check();
    const add = settings.getByRole("button", { name: "Button", exact: true });
    await add.click();
    await settings.getByLabel("Tycho command", { exact: true }).click();
    const options = page.getByRole("listbox", { name: "Tycho command" });
    await expect(options).not.toContainText("Unavailable now");
    await options.getByRole("option", { name: /Clear Selection/ }).click();
    await expect(settings.getByText(/Select one or more items in the focused pane/)).toBeVisible();
    await add.click();
    await settings.getByLabel("Search commands").fill("compare.hex");
    await settings.getByLabel("Search commands").press("Enter");
    await expect(settings.getByText(/Opens a file picker/)).toBeVisible();
    await settings.getByRole("button", { name: "Apply", exact: true }).click();
    await settings.getByRole("button", { name: "Done", exact: true }).click();

    const toolbar = page.getByRole("toolbar", { name: "Workspace display controls" });
    const clear = toolbar.getByRole("button", { name: "Clear Selection" });
    const hex = toolbar.getByRole("button", { name: "Compare as Hex" });
    await expect(clear).toBeDisabled();
    await expect(hex).toBeEnabled();
    const viewer = page.getByRole("dialog", { name: "Compare Files" });
    const picks = ["/work/project/a.txt", "/work/other/readme.md"];
    await page.evaluate(paths => { Object.assign(window, { __pickedFiles: paths }); }, picks);
    await hex.click();
    await expect(viewer.getByRole("group", { name: "Hex alignment" })).toBeVisible();
    await viewer.getByRole("button", { name: "Close comparison" }).click();
    await row(page, "primary", "a.txt").click();
    await expect(clear).toBeEnabled();
    await clear.click();
    await expect(clear).toBeDisabled();
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    await hex.click();
    await expect(viewer.getByRole("group", { name: "Hex alignment" })).toBeVisible();
    expect(await page.evaluate(() => (window as Window & { __comparedPaths?: string[] }).__comparedPaths))
      .toEqual(["/work/project/a.txt", "/work/project/b.txt"]);
  });

  test("the custom default comparison picks files in Light without enabling visual formats", async ({ page }) => {
    await page.evaluate(() => {
      const profiles = JSON.parse(localStorage.getItem("tycho:workspace-profiles")!);
      const settings = profiles.profiles[profiles.activeProfileName].settingsSnapshot;
      settings.comparison = { level: "light", defaultAction: "smart" };
      settings.mainToolbarConfig = {
        schemaVersion: 2, enabled: true, displayMode: "iconOnly",
        items: ["compare.default", "compare.picture"].map(commandId => ({
          kind: "button", id: commandId, enabled: true, label: commandId, icon: "files",
          action: { kind: "tychoCommand", commandId },
        })),
      };
      localStorage.setItem("tycho:workspace-profiles", JSON.stringify(profiles));
    });
    await page.reload();
    await expect(row(page, "primary", "a.txt")).toBeVisible();
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    await expect(toolbar.getByRole("button", { name: "compare.picture" })).toBeDisabled();
    const paths = ["/work/project/a.txt", "/work/other/readme.md"];
    await page.evaluate(files => { Object.assign(window, { __pickedFiles: files }); }, paths);
    await toolbar.getByRole("button", { name: "compare.default" }).click();
    await expect.poll(() => page.evaluate(() => (window as Window & { __quickPaths?: string[] }).__quickPaths))
      .toEqual(paths);
    await expect(page.getByRole("dialog", { name: "Compare Files" })).toHaveCount(0);
  });

  test("custom folder comparison prompts for both folders and cancels without opening tabs", async ({ page }) => {
    const target = page.locator(".main-toolbar [data-toolbar-item-id]").first();
    await target.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Edit button…" }).click();
    const edit = page.getByRole("dialog", { name: "Edit Button" });
    await edit.getByLabel("Search commands").fill("panes.compareFolders");
    await edit.getByLabel("Search commands").press("Enter");
    await expect(edit.getByText(/Opens a folder picker/)).toBeVisible();
    await edit.getByRole("button", { name: "Apply", exact: true }).click();
    await edit.getByRole("button", { name: "Done", exact: true }).click();
    await page.evaluate(() => { Object.assign(window, { __pickedFiles: ["/work/other"] }); });
    await target.click();
    await expect.poll(() => page.evaluate(() => (window as Window & { __pickedFiles?: string[] }).__pickedFiles)).toEqual([]);
    await expect(pane(page, "primary").locator(".file-list-tab")).toHaveCount(1);
    await expect(pane(page, "secondary")).toHaveCount(0);
    await page.evaluate(() => { Object.assign(window, { __pickedFiles: ["/work/other", "/work/project/src"] }); });
    await target.click();
    await expect(currentFolder(page, "primary")).toHaveText("other");
    await expect(currentFolder(page, "secondary")).toHaveText("src");
  });

  test("Smart compares two files in displayed order and a single file by name", async ({ page }) => {
    const target = () => page.evaluate(() => {
      const state = window as typeof window & { __comparedPaths?: string[]; __quickPaths?: string[] };
      return state.__comparedPaths ?? state.__quickPaths;
    });
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    const compare = toolbar.getByRole("button", { name: /^(Compare Files|Quick Compare)$/ });
    await row(page, "primary", "b.txt").click();
    await row(page, "primary", "a.txt").click({ modifiers: ["Control"] });
    await compare.click();
    await expect.poll(target).toEqual(["/work/project/a.txt", "/work/project/b.txt"]);
    const dialog = page.getByRole("dialog", { name: "Compare Files" });
    await dialog.getByRole("button", { name: "Swap Sides" }).click();
    await expect.poll(target).toEqual(["/work/project/b.txt", "/work/project/a.txt"]);
    await dialog.getByRole("button", { name: "Close comparison" }).click();
    await row(page, "primary", "a.txt").click();
    await page.getByTitle("Split vertically").click();
    await expect(row(page, "secondary", "a.txt")).toBeVisible();
    await expect(compare).toHaveAttribute("title", /other pane/);
    await compare.click();
    await expect.poll(target).toEqual(["/work/project/a.txt", "/work/project/a.txt"]);
  });

  test("a missing counterpart offers a picker, not a folder comparison", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "secondary", "readme.md").click();
    await page.getByRole("toolbar", { name: "Main toolbar" }).getByRole("button", { name: /^(Compare Files|Quick Compare)$/ }).click();
    const choose = page.getByRole("button", { name: "Choose Other File…" });
    await expect(choose).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Compare Folders" })).toHaveCount(0);
    await page.evaluate(() => { Object.assign(window, { __pickedFiles: ["/work/project/a.txt"] }); });
    await choose.click();
    await expect.poll(() => page.evaluate(() => {
      const state = window as typeof window & { __comparedPaths?: string[]; __quickPaths?: string[] };
      return state.__comparedPaths ?? state.__quickPaths;
    })).toEqual(["/work/project/a.txt", "/work/other/readme.md"]);
  });

  test("comparison settings stage pin order, honor Light, and remember only successful modes", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await page.setViewportSize({ width: 1536, height: 864 });
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    const menu = async (name: string) => {
      await toolbar.getByRole("button", { name: "Comparison options" }).click();
      await page.getByRole("menuitem", { name, exact: true }).click();
    };
    const dialog = page.getByRole("dialog", { name: "Settings" });
    const select = async (label: string, value: string) => {
      await dialog.getByRole("button", { name: label, exact: true }).click();
      await page.getByRole("option", { name: value, exact: true }).click();
    };
    await menu("Customize Compare…");
    await select("Compare controls", "Compact group");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Compare controls" })).toHaveText(/Split button/);
    await select("Compare controls", "Compact group");
    await select("CompareCraft integration", "Light — exact byte check");
    await select("Default comparison", "Remember last comparison");
    await select("Remember for", "Across restarts");
    await dialog.getByRole("button", { name: "Move Compare Folders up" }).click();
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();
    await page.keyboard.press("Escape");
    const buttons = toolbar.getByRole("button", { name: /^(Quick Compare|Compare Folders)$/ });
    await expect(buttons).toHaveText(["Folders", "Quick"]);
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    await toolbar.getByRole("button", { name: "Quick Compare" }).click();
    await expect(page.getByLabel("Notifications")).toContainText("differ in size");
    await expect(page.getByRole("dialog", { name: "Compare Files" })).toHaveCount(0);
    expect(await page.evaluate(() => performance.getEntriesByType("resource")
      .filter(entry => /CompareCraftHost|ComparisonDesktop|@comparecraft_embedded/.test(entry.name))
      .map(entry => entry.name))).toEqual([]);
    await page.reload();
    await page.setViewportSize({ width: 960, height: 768 });
    await expect(toolbar.getByRole("button", { name: "Quick Compare" })).toBeDisabled();
    await menu("Customize Compare…");
    await select("Remember for", "This session");
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(toolbar.getByRole("button", { name: "Compare Folders" })).toBeVisible();
    await page.setViewportSize({ width: 1536, height: 864 });
    await expect(buttons).toHaveText(["Folders", "Quick"]);
  });

  test("comparison marks survive navigation but refuse a replacement file", async ({ page }) => {
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    const choose = async (name: string) => {
      await toolbar.getByRole("button", { name: "Comparison options" }).click();
      await page.getByRole("menuitem", { name, exact: true }).click();
    };
    await row(page, "primary", "a.txt").click();
    await choose("Mark for Comparison");
    await expect(page.getByLabel("Notifications")).toContainText("Marked a.txt");
    await splitWithSecondaryAtOther(page);
    await row(page, "secondary", "readme.md").click();
    await page.evaluate(() => {
      Object.assign(window, { __identities: { "/work/project/a.txt": "replacement" } });
    });

    await choose("Compare With a.txt");
    await expect(page.getByLabel("Notifications")).toContainText("marked file was replaced");
    await choose("Clear Comparison Mark");
    await page.evaluate(() => {
      Object.assign(window, { __pickedFiles: ["/work/project/a.txt", "/work/other/readme.md"] });
    });
    await choose("Choose Two Files…");
    await expect.poll(() => page.evaluate(() => {
      const state = window as typeof window & { __comparedPaths?: string[]; __quickPaths?: string[] };
      return state.__comparedPaths ?? state.__quickPaths;
    })).toEqual(["/work/project/a.txt", "/work/other/readme.md"]);
  });

  test("fixed Files never falls back to open folders, and a successful marked pair retires its mark", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    const options = toolbar.getByRole("button", { name: "Comparison options" });
    await options.click();
    await page.getByRole("menuitem", { name: "Customize Compare…" }).click();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await dialog.getByLabel("Default comparison").click();
    await page.getByRole("option", { name: "Files", exact: true }).click();
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(toolbar.getByRole("button", { name: /^(Compare Files|Quick Compare)$/ })).toBeDisabled();
    await row(page, "primary", "a.txt").click();
    await options.click();
    await page.getByRole("menuitem", { name: "Mark for Comparison" }).click();
    await expect(page.getByLabel("Notifications")).toContainText("Marked a.txt");
    await row(page, "secondary", "readme.md").click();
    await options.click();
    await page.getByRole("menuitem", { name: "Compare With a.txt" }).click();
    await page.getByRole("button", { name: "Close comparison" }).click();
    await options.click();
    await expect(page.getByRole("menuitem", { name: "Clear Comparison Mark" })).toHaveCount(0);
    await expect(page.getByRole("menuitem", { name: "Compare With Marked File" })).toHaveAttribute("aria-disabled", "true");
  });

  test("picked comparison folders open fresh tabs and Exit leaves the originals available", async ({ page }) => {
    await page.evaluate(() => {
      Object.assign(window, { __pickedFiles: ["/work/other", "/work/project/src"] });
    });
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    await toolbar.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Choose Two Folders…" }).click();
    await expect(currentFolder(page, "primary")).toHaveText("other");
    await expect(currentFolder(page, "secondary")).toHaveText("src");
    await expect(row(page, "primary", "readme.md")).toHaveAttribute("data-compare", "leftOnly");
    await toolbar.getByRole("button", { name: "Exit comparison" }).click();
    await expect(pane(page, "primary").locator(".file-list-tab")).toHaveCount(2);
    await expect(pane(page, "secondary").locator(".file-list-tab")).toHaveCount(1);
    await pane(page, "primary").getByRole("tab", { name: /^project/ }).click();
    await expect(currentFolder(page, "primary")).toHaveText("project");
  });

  test("a failed comparison folder load restores both original tabs without marks", async ({ page }) => {
    await page.getByTitle("Split vertically").click();
    await row(page, "primary", "src").click();
    await row(page, "secondary", "src").click();
    await page.evaluate(() => { Object.assign(window, { __failedFolder: "/work/project/src" }); });
    await page.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Compare Selected Subfolders" }).click();
    await expect(page.getByLabel("Notifications")).toContainText("No longer accessible");
    for (const side of ["primary", "secondary"] as const) {
      await expect(currentFolder(page, side)).toHaveText("project");
      await expect(pane(page, side).locator(".file-list-tab")).toHaveCount(1);
    }
    await expect(page.locator("[data-compare]")).toHaveCount(0);
  });

  test("Compare Files needs one file per pane and reports the result", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    const compareFiles = bar(page).getByRole("button", { name: /^Compare Files/ });
    await expect(compareFiles).toBeDisabled();
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    await compareFiles.click();
    const dialog = page.getByRole("dialog", { name: "Compare Files" });
    await expect(dialog.getByText("Hello", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("status")).toContainText("1 unimportant");
    await dialog.getByRole("button", { name: "Next difference" }).click();
    await expect(dialog.getByRole("status")).toContainText("Difference 2 of 2");
    await dialog.getByRole("checkbox", { name: "Strict" }).check();
    await expect(dialog.getByRole("status")).toContainText("2 important");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(compareFiles).toBeFocused();
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    await toolbar.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Quick Compare" }).click();
    await expect(page.getByLabel("Notifications")).toContainText("The files differ in size.");
  });

  async function enableFull(page: Page, desktop = false) {
    await page.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Customize Compare…" }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(settings).toContainText("Active: Standard");
    await settings.getByRole("button", { name: "CompareCraft integration" }).click();
    await page.getByRole("option", { name: /Full — tabbed workbench/ }).click();
    const desktopFirst = settings.getByRole("checkbox", { name: /Open new docked comparisons/ });
    if (desktop) await expect(desktopFirst).toBeChecked();
    else await desktopFirst.uncheck();
    await settings.getByRole("button", { name: "Apply", exact: true }).click();
    await page.keyboard.press("Escape");
  }

  async function mockDesktop(page: Page) {
    await page.evaluate(() => {
      const bridge = (window as typeof window & { __TAURI_INTERNALS__: {
        invoke: (command: string, args: {operation: {kind: string; path: string}; save: boolean}) => Promise<unknown>;
      }}).__TAURI_INTERNALS__;
      const invoke = bridge.invoke;
      bridge.invoke = async (command, args) => {
        if (command === "comparison_desktop_view") {
          const op = args.operation;
          if (op.kind === "detect") return "text";
          if (op.kind === "text") return { path: op.path, lines: [op.path.endsWith("a.txt") ? "before" : "after"],
            encoding: "UTF-8", eol: "LF", finalNewline: true, size: 6, readOnly: false, version: "abc" };
          if (op.kind === "diff") return { important: 1, unimportant: 0, identical: false, sameLines: 0,
            hunks: [{ start: 0, end: 1, important: true }], rows: [{ k: "changed", l: 0, r: 0, h: 0 }] };
        }
        if (command === "comparison_desktop_report") return "<html><body><table><tr><td>desktop report</td></tr></table></body></html>";
        return invoke(command, args);
      };
    });
  }

  test("Full routes large inputs directly to the desktop and can raise a profile limit without leaving it", async ({ page }) => {
    await enableFull(page, true);
    await mockDesktop(page);
    await page.evaluate(() => {
      const bridge = (window as typeof window & { __TAURI_INTERNALS__: {
        invoke: (command: string, args: { operation: { kind: string }; textLimits: { fileKiB: number; lines: number } }) => Promise<unknown>;
      }}).__TAURI_INTERNALS__;
      const invoke = bridge.invoke;
      bridge.invoke = async (command, args) => {
        if (command === "compare_visual_files") {
          document.body.dataset.simplified = "called";
          throw "tooLarge";
        }
        if (command === "comparison_desktop_view" && args.operation.kind === "text") {
          if (args.textLimits.lines < 30000) throw "Full text limit: 25000 lines per file.";
        }
        return invoke(command, args);
      };
    });
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    await page.getByRole("button", { name: "Compare Files", exact: true }).click();
    const frame = page.frameLocator('iframe[title="CompareCraft desktop"]');
    const warning = frame.getByRole("alert");
    await expect(warning).toContainText("25000 lines");
    await expect(page.getByRole("dialog", { name: "Compare Files" })).toHaveCount(0);
    await warning.getByRole("button", { name: "Quick Compare" }).click();
    await expect(warning).toContainText("differ in size");
    await warning.getByRole("button", { name: "Comparison settings" }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    const size = settings.getByRole("spinbutton", { name: "Full text file size (KiB)" });
    const lines = settings.getByRole("spinbutton", { name: "Full text lines per file" });
    const apply = settings.getByRole("button", { name: "Apply", exact: true });
    await expect(size).toHaveValue("2048");
    await expect(lines).toHaveValue("25000");
    await size.fill("8193");
    await expect(apply).toBeDisabled();
    await size.fill("4096");
    await lines.fill("30000");
    await apply.click();
    await page.keyboard.press("Escape");
    await warning.getByRole("button", { name: "Retry" }).click();
    await expect(frame.locator(".tab-view:visible")).toContainText("after");
    await expect(warning).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveAttribute("data-simplified", "called");
    await page.getByRole("button", { name: "Simplified viewer" }).click();
    await expect(page.getByRole("dialog", { name: "Compare Files" })).toContainText("too large");
    await page.reload();
    await page.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Customize Compare…" }).click();
    await expect(size).toHaveValue("4096");
    await expect(lines).toHaveValue("30000");
  });

  test("CompareCraft reviews both sides individually and never discards unchecked files on a partial save", async ({ page }) => {
    await enableFull(page, true);
    await mockDesktop(page);
    await page.evaluate(() => {
      const bridge = (window as typeof window & { __TAURI_INTERNALS__: {
        invoke: (command: string, args: { edit: { path: string } }) => Promise<unknown>;
      }}).__TAURI_INTERNALS__;
      const invoke = bridge.invoke;
      const saves: string[] = [];
      Object.assign(window, { saves });
      bridge.invoke = async (command, args) => {
        if (command !== "save_comparison_text") return invoke(command, args);
        saves.push(args.edit.path);
        if (args.edit.path.endsWith("b.txt")) throw "Original changed";
        return { version: "new" };
      };
    });
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    await page.getByRole("button", { name: "Compare Files", exact: true }).click();
    const editor = page.locator('iframe[title="CompareCraft desktop"]');
    const frame = editor.contentFrame();
    await expect(frame.locator(".tab-view:visible")).toContainText("before");
    for (const side of ["left", "right"]) {
      await frame.getByText(`Edit ${side} as text`, { exact: true }).click();
      await frame.locator(".edit-all").fill(`edited ${side}`);
      await frame.getByRole("button", { name: "Apply", exact: true }).click();
    }
    const review = page.getByRole("dialog", { name: "Unsaved CompareCraft changes" });
    const close = page.getByRole("button", { name: "Close CompareCraft workspace" });
    const a = review.getByRole("checkbox", { name: /a\.txt/ });
    const b = review.getByRole("checkbox", { name: /b\.txt/ });
    await frame.locator(".tab-close").click();
    await expect(a).toBeChecked();
    await expect(b).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(review).toHaveCount(0);
    await expect(frame.locator(".tab-view:visible")).toContainText("edited right");
    await page.getByRole("tab", { name: "Files", exact: true }).click();
    await close.click();
    await expect(a).toBeChecked();
    await b.uncheck();
    await review.getByRole("button", { name: "Save selected" }).click();
    await expect(a).toHaveCount(0);
    await expect(b).toBeVisible();
    await review.getByRole("button", { name: "Cancel" }).click();
    await expect(editor).toHaveCount(1);
    await close.click();
    await expect(b).toBeChecked();
    await expect(a).toHaveCount(0);
    await review.getByRole("button", { name: "Save selected" }).click();
    await expect(review.getByRole("alert")).toContainText("b.txt");
    await expect(review.getByRole("alert")).toContainText("Original changed");
    expect(await page.evaluate(() => (window as typeof window & { saves: string[] }).saves))
      .toEqual(["/work/project/a.txt", "/work/project/b.txt"]);
    await review.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("tab", { name: "CompareCraft" }).click();
    await expect(frame.locator(".tab-dirty")).toHaveCount(1);
    await close.click();
    await review.getByRole("button", { name: "Discard all" }).click();
    await expect(editor).toHaveCount(0);
  });

  test("CompareCraft keeps tab review scoped and blocks saving an unapplied draft", async ({ page }) => {
    await enableFull(page, true);
    await mockDesktop(page);
    const editor = page.locator('iframe[title="CompareCraft desktop"]');
    const frame = editor.contentFrame();
    const close = page.getByRole("button", { name: "Close CompareCraft workspace" });
    const review = page.getByRole("dialog", { name: "Unsaved CompareCraft changes" });
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    for (const side of ["left", "right"]) {
      await page.getByRole("button", { name: "Compare Files", exact: true }).click();
      const tab = frame.locator(".tab-view:visible");
      await expect(tab).toContainText("before");
      await tab.getByText(`Edit ${side} as text`, { exact: true }).click();
      await frame.locator(".edit-all").fill(`pending ${side}`);
      if (side === "right") {
        await close.click();
        await expect(review.getByRole("alert")).toContainText("Finish or cancel");
        await expect(review.getByRole("button", { name: "Save selected" })).toHaveCount(0);
        await review.getByRole("button", { name: "Cancel" }).click();
        await expect(frame.locator(".edit-all")).toHaveValue("pending right");
      }
      await frame.getByRole("button", { name: "Apply", exact: true }).click();
      if (side === "left") await page.getByRole("tab", { name: "Files", exact: true }).click();
    }
    await frame.locator(".tab.active .tab-close").click();
    await expect(review.getByRole("checkbox")).toHaveCount(1);
    await expect(review.getByRole("checkbox", { name: /Right/ })).toBeChecked();
    await review.getByRole("button", { name: "Cancel" }).click();
    await close.click();
    await expect(review.getByRole("checkbox")).toHaveCount(2);
    await review.getByRole("button", { name: "Discard all" }).click();
    await expect(editor).toHaveCount(0);
  });

  test("Full shows the central tab row only while the CompareCraft workspace is open", async ({ page }) => {
    await enableFull(page, true);
    await page.reload();
    await mockDesktop(page);
    const strip = page.getByRole("tablist", { name: "Central workspace" });
    const files = strip.getByRole("tab", { name: "Files", exact: true });
    const desktop = strip.getByRole("tab", { name: "CompareCraft" });
    const shortcut = page.getByRole("navigation", { name: "Activity" }).getByRole("button", { name: "CompareCraft" });
    const close = page.getByRole("button", { name: "Close CompareCraft workspace" });
    const editor = page.locator('iframe[title="CompareCraft desktop"]');
    const frame = editor.contentFrame();
    const compare = page.getByRole("toolbar", { name: "Main toolbar" }).getByRole("button", { name: "Compare Files", exact: true });
    const filesPanel = page.locator("#workspace-files");
    await expect(filesPanel).toBeVisible();
    await expect(strip).toHaveCount(0);
    await expect(filesPanel).not.toHaveAttribute("aria-labelledby");
    const topGap = () => page.locator(".grid-center > .central-surfaces").evaluate(
      surface => surface.getBoundingClientRect().top - surface.parentElement!.getBoundingClientRect().top,
    );
    expect(await topGap()).toBe(0);
    await expect(editor).toHaveCount(0);
    await shortcut.click();
    await expect(frame.getByText("New session", { exact: true })).toBeVisible();
    await files.click();
    await expect(files).toHaveAttribute("aria-selected", "true");
    await expect(desktop).toHaveAttribute("aria-selected", "false");
    await close.click();
    await expect(strip).toHaveCount(0);
    expect(await topGap()).toBe(0);
    await expect(filesPanel).not.toHaveAttribute("role");
    await expect(editor).toHaveCount(0);
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    await compare.click();
    await expect(frame.locator(".tab-close")).toHaveCount(1);
    await files.click();
    await compare.click();
    await expect(frame.locator(".tab-close")).toHaveCount(2);
    await frame.locator(".tab.active .tab-close").click();
    await expect(frame.locator(".tab-close")).toHaveCount(1);
    await expect(desktop).toHaveAttribute("aria-selected", "true");
    // The last click destroys the frame itself; dispatch the pointer from the parent.
    const box = await frame.locator(".tab-close").boundingBox();
    if (!box) throw new Error("Missing final comparison close button");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(strip).toHaveCount(0);
    await expect(filesPanel).toBeVisible();
    await expect(shortcut).toHaveAttribute("aria-pressed", "false");
    await expect(row(page, "primary", "a.txt")).toHaveClass(/selected/);
    await compare.click();
    await expect(frame.locator(".tab-view:visible")).toContainText("before");
    await frame.locator(".tab-view:visible .toolbar").click({ position: { x: 2, y: 2 } });
    await page.keyboard.press("Control+w");
    await expect(strip).toHaveCount(0);
    await expect(editor).toHaveCount(0);
    await expect(shortcut).toBeVisible();
  });

  test("Full center tabs and Activity share one desktop, protecting hidden edits across file comparisons", async ({ page }) => {
    const strip = page.getByRole("tablist", { name: "Central workspace" });
    const files = strip.getByRole("tab", { name: "Files", exact: true });
    const desktop = strip.getByRole("tab", { name: "CompareCraft" });
    const shortcut = page.getByRole("navigation", { name: "Activity" }).getByRole("button", { name: "CompareCraft" });
    await expect(strip).toHaveCount(0);
    await expect(shortcut).toHaveCount(0);
    await enableFull(page, true);
    await mockDesktop(page);
    await expect(strip).toHaveCount(0);
    await expect(page.locator(".grid-center iframe")).toHaveCount(0);
    await shortcut.click();
    const editor = page.locator('.grid-center iframe[title="CompareCraft desktop"]');
    const frame = editor.contentFrame();
    await expect(frame.getByText("New session", { exact: true })).toBeVisible();
    await expect(desktop).toHaveAttribute("aria-selected", "true");
    await expect(frame.locator("html")).toHaveAttribute("data-theme", await page.evaluate(() => document.documentElement.style.colorScheme));
    await expect(row(page, "primary", "a.txt")).toBeHidden();
    await expect(page.locator(".grid-left")).toBeVisible();
    await shortcut.click();
    await expect(files).toHaveAttribute("aria-selected", "true");
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    const compare = page.getByRole("toolbar", { name: "Main toolbar" }).getByRole("button", { name: "Compare Files", exact: true });
    await compare.click();
    await expect(frame.locator(".tab-view:visible")).toContainText("before");
    await frame.getByRole("button", { name: /Next$/, exact: false }).first().click();
    await frame.getByRole("button", { name: /Copy to Right/ }).click();
    await expect(frame.locator(".tab-dirty")).toHaveCount(1);
    await files.click();
    await expect(shortcut).toHaveAttribute("aria-pressed", "false");
    await expect(editor).toBeHidden();
    await expect(row(page, "primary", "b.txt")).toHaveClass(/selected/);
    await page.locator(".activity-bar").getByRole("button", { name: "Workspace profile switcher" }).click();
    await page.getByText("Manage Profiles...", { exact: true }).click();
    const profiles = page.locator(".manage-profiles-dialog");
    await profiles.locator(".manage-profiles-new-input").fill("Temporary");
    await profiles.getByRole("button", { name: "New Empty Profile" }).click();
    await profiles.locator('[data-profile-name="Temporary"]').getByRole("button", { name: "Switch", exact: true }).click();
    await expect(profiles).toContainText("Could not switch to profile: Temporary");
    await profiles.locator(".settings-dialog-close").click();
    await page.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Customize Compare…" }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("button", { name: "CompareCraft integration" }).click();
    await page.getByRole("option", { name: "Use recommended" }).click();
    await settings.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(page.getByLabel("Notifications")).toContainText("CompareCraft");
    await page.keyboard.press("Escape");
    await compare.click();
    await expect(shortcut).toHaveAttribute("aria-pressed", "true");
    await expect(frame.locator(".tabbar .tab:not(.home-tab)")).toHaveCount(2);
    await expect(frame.locator(".tab-dirty")).toHaveCount(1);
    await files.click();
    await files.press("ArrowRight");
    await expect(desktop).toHaveAttribute("aria-selected", "true");
    await expect(frame.locator(".tab-dirty")).toHaveCount(1);
    await expect(editor).toHaveCount(1);
    await page.setViewportSize({ width: 780, height: 650 });
    await expect(desktop).toBeInViewport();
    await expect(editor).toBeInViewport();
    await expect(page.getByRole("button", { name: "Close CompareCraft workspace" })).toBeInViewport();
  });

  test("Full opens the actual desktop menus, reports and merge, then returns to the snapshot", async ({ page }) => {
    await enableFull(page, true);
    await mockDesktop(page);
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    await page.getByRole("button", { name: "Compare Files", exact: true }).click();
    const frame = page.frameLocator('iframe[title="CompareCraft desktop"]');
    await expect(frame.locator(".tab-view:visible")).toContainText("before");
    await expect(frame.locator(".tab-view:visible")).toContainText("after");
    await frame.getByRole("button", { name: "Diffs", exact: true }).click();
    await expect(frame.getByRole("button", { name: "Diffs", exact: true })).toHaveClass(/active/);
    await frame.getByText("Search", { exact: true }).first().click();
    await expect(frame.getByText(/Next Difference Section/).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await frame.getByRole("button", { name: "Report…", exact: true }).click();
    await expect(frame.getByText("Side-by-side", { exact: true })).toHaveCount(1);
    await frame.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(frame.frameLocator(".report-preview").locator("td")).toContainText("desktop report");
    await frame.getByRole("button", { name: "Close", exact: true }).last().click();
    await frame.getByRole("button", { name: "Close", exact: true }).last().click();
    await frame.getByText("Session", { exact: true }).first().click();
    await frame.getByText("Merge Files", { exact: true }).click();
    await expect(frame.locator(".tab-view:visible")).toContainText("Center");
    await page.getByRole("button", { name: "Simplified viewer" }).click();
    await expect(page.getByRole("button", { name: "Report", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await page.getByRole("button", { name: "Desktop tools", exact: true }).click();
    await expect(frame.getByText("New session", { exact: true })).toBeVisible();
    await expect(frame.locator(".new-card")).toHaveCount(5);
  });

  test("Full keeps independent comparisons, restores only named recipes and adds workspaces atomically", async ({ page }) => {
    await enableFull(page);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const show = async () => {
      await button("Comparison options").click();
      await page.getByRole("menuitem", { name: "Show Workbench" }).click();
    };
    const save = async (kind: string, name: string) => {
      await page.getByLabel("Save as name").fill(name);
      await button(`Save ${kind}`).click();
    };
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    await button("Compare Files").click();
    await page.getByLabel("Strict", { exact: true }).check();
    await button("Home").click();
    await save("Session", "Audit");
    await button("Lock Audit").click();
    await save("Session", "audit");
    const alert = page.getByRole("dialog", { name: "CompareCraft Home" }).getByRole("alert");
    await expect(alert).toContainText("locked");
    await save("Preset", "Exact");
    await button("Return to Files").click();
    await expect(row(page, "primary", "a.txt")).toHaveClass(/selected/);
    await button("Comparison options").click();
    await page.getByRole("menuitem", { name: "Compare as Hex" }).click();
    await expect(page.getByRole("tab", { name: /Hex/ })).toBeVisible();
    await button("Home").click();
    await save("Workspace", "Review");
    await button("Apply Exact").click();
    await expect(page.getByLabel("Strict", { exact: true })).toBeChecked();
    await button("Open as Hex in new tab").click();
    await button("Close comparison").click();
    await expect(page.getByLabel("Strict", { exact: true })).toBeChecked();
    await page.keyboard.press("Escape");
    await show();
    await expect(page.getByLabel("Strict", { exact: true })).toBeChecked();
    await page.reload();
    await expect(row(page, "primary", "a.txt")).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Compare Files" })).toHaveCount(0);
    await show();
    await expect(button("Unlock Audit")).toBeVisible();
    await button("Open Audit").click();
    await expect(page.getByLabel("Strict", { exact: true })).toBeChecked();
    for (let i = 0; i < 5; i++) {
      await button("Home").click();
      await button("Open Review").click();
    }
    await expect(page.getByRole("tablist", { name: "Comparison tabs" }).getByRole("tab")).toHaveCount(11);
    await button("Home").click();
    await button("Open Review").click();
    await expect(alert).toContainText("12");
    await expect(page.getByRole("tablist", { name: "Comparison tabs" }).getByRole("tab")).toHaveCount(11);
    await page.getByRole("tablist", { name: "Comparison tabs" }).getByRole("tab").last().click();
    await expect(page.getByRole("tablist", { name: "Comparison tabs" }).getByRole("tab").last()).toBeInViewport();
    await button("Return to Files").click();
    await button("Comparison options").click();
    await page.getByRole("menuitem", { name: "Customize Compare…" }).click();
    await button("CompareCraft integration").click();
    await page.getByRole("option", { name: "Use recommended" }).click();
    await button("Apply").click();
    await page.keyboard.press("Escape");
    await enableFull(page);
    await show();
    await expect(page.getByRole("tablist", { name: "Comparison tabs" }).getByRole("tab")).toHaveCount(0);
    await expect(button("Open Review")).toBeVisible();
  });

  test("Full reports use the selected snapshot without reading again and only print the preview", async ({ page }) => {
    await enableFull(page);
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("Compare Files").click();
    await page.getByLabel("Strict", { exact: true }).check();
    await page.evaluate(() => {
      const bridge = (window as typeof window & { __TAURI_INTERNALS__: {
        invoke: (command: string, args: unknown) => Promise<unknown>;
      }}).__TAURI_INTERNALS__;
      const invoke = bridge.invoke;
      bridge.invoke = async (command, args) => {
        if (command === "compare_visual_files") throw "unavailable";
        if (command === "print_comparison_report") {
          document.body.dataset.printed = "true";
          return;
        }
        if (command === "export_comparison") {
          Object.assign(window, { lastExport: args });
          return false;
        }
        return invoke(command, args);
      };
    });
    await button("Report").click();
    const preview = page.getByRole("dialog", { name: "Comparison report" });
    await expect(preview.locator("pre")).toContainText("strict");
    await expect(preview.locator("pre")).not.toContainText("Hello");
    await preview.getByRole("button", { name: "Details" }).click();
    await expect(preview.locator("pre")).toContainText("Hello");
    await button("Save HTML…").click();
    await expect(preview.getByRole("status")).toHaveText("Export cancelled.");
    expect(await page.evaluate(() => (window as typeof window & { lastExport: unknown }).lastExport))
      .toEqual({ format: "html", body: await preview.locator("pre").textContent() });
    await button("Print…").click();
    await expect(page.locator("body")).toHaveAttribute("data-printed", "true");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("#root")).toBeHidden();
    await expect(preview.locator("pre")).toBeVisible();
    await expect(button("Save HTML…")).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    await page.keyboard.press("Escape");
    await expect(preview).toBeHidden();
    await expect(button("Report")).toBeFocused();
    await expect(page.getByLabel("Strict", { exact: true })).toBeChecked();
  });

  test("Full Home inspects an inert inventory and re-exports the exact snapshot document", async ({ page }) => {
    await enableFull(page);
    const data = '{"format":"comparecraft-snapshot","version":1,"root":"mem:/test","created":0,"entries":[{"rel":"<img src=x>","dir":false,"size":9007199254740993,"modified":null,"crc":null}]}';
    await page.evaluate(document => {
      Object.assign(window, { __pickedFiles: ["/work/test.ccsnap", "/work/bad.ccsnap"] });
      const bridge = (window as typeof window & { __TAURI_INTERNALS__: {
        invoke: (command: string, args: { path?: string; body?: string; format?: string }) => Promise<unknown>;
      }}).__TAURI_INTERNALS__;
      const invoke = bridge.invoke;
      bridge.invoke = async (command, args) => {
        if (command === "inspect_comparison_snapshot") {
          if (args.path !== "/work/test.ccsnap") throw "Invalid snapshot";
          return { files: 1, folders: 0, document };
        }
        if (command === "export_comparison") return args.body === document && args.format === "snapshot";
        return invoke(command, args);
      };
    }, data);
    await page.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Show Workbench" }).click();
    const inspect = page.getByRole("button", { name: "Inspect Snapshot…" });
    await inspect.click();
    const dialog = page.getByRole("dialog", { name: "Folder snapshot" });
    await expect(dialog).toContainText("<img src=x>");
    await expect(dialog).toContainText("9007199254740993");
    await expect(dialog.locator("img")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Save Snapshot As…" }).click();
    await expect(dialog.getByRole("status")).toHaveText("Export saved.");
    await page.keyboard.press("Escape");
    await inspect.click();
    await expect(page.getByRole("dialog", { name: "CompareCraft Home" }).getByRole("alert")).toContainText("Invalid snapshot");
    await expect(dialog).toBeHidden();
  });

  test("Full preserves patch navigation when switching tabs and revalidates closed inputs", async ({ page }) => {
    await page.goto("/?patch");
    await enableFull(page);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await row(page, "primary", "change.patch").click();
    await button("Comparison options").click();
    await page.getByRole("menuitem", { name: "View Patch" }).click();
    await button("Next file").click();
    await button("Return to Files").click();
    await row(page, "primary", "a.txt").click();
    await row(page, "primary", "b.txt").click({ modifiers: ["Control"] });
    await button("Compare Files").click();
    await page.getByRole("tab", { name: /change.patch/ }).click();
    const patch = page.getByRole("dialog", { name: "View Patch" });
    await expect(patch.getByRole("status")).toContainText("File 2 of 2");
    await button("Close comparison").click();
    await button("Home").click();
    await page.evaluate(() => {
      const bridge = (window as typeof window & { __TAURI_INTERNALS__: {
        invoke: (command: string, args: unknown) => Promise<unknown>;
      }}).__TAURI_INTERNALS__;
      const invoke = bridge.invoke;
      bridge.invoke = async (command, args) => {
        if (command === "view_patch_file") throw "unavailable";
        return invoke(command, args);
      };
    });
    await button("Reopen change.patch").click();
    await expect(patch.getByRole("alert")).toContainText("missing");
    await expect(patch).not.toContainText("not markup");
    await button("Close comparison").click();
    await expect(page.getByLabel("Strict", { exact: true })).toBeVisible();
  });

  test("View Patch reads one focused file without offering pair actions or executing markup", async ({ page }) => {
    await page.goto("/?patch");
    await row(page, "primary", "change.patch").click();
    await page.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "View Patch" }).click();
    const viewer = page.getByRole("dialog", { name: "View Patch" });
    await expect(viewer.getByRole("status")).toContainText("File 1 of 2");
    await viewer.getByRole("button", { name: "Next file" }).click();
    await expect(viewer.getByRole("status")).toContainText("File 2 of 2");
    await expect(viewer.getByText("+<script>not markup</script>")).toBeVisible();
    await expect(viewer.getByRole("button", { name: /Swap Sides|Quick Compare/ })).toHaveCount(0);
    await viewer.getByRole("button", { name: "Reload" }).click();
    await expect(viewer.getByRole("status")).toContainText("File 1 of 2");
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(row(page, "primary", "change.patch")).toHaveClass(/selected/);
  });

  test("Compare as Picture displays byte and pixel results without text controls", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    await page.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Compare as Picture" }).click();
    const viewer = page.getByRole("dialog", { name: "Compare Files" });
    await expect(viewer.getByRole("img")).toHaveCount(3);
    await expect(viewer.getByRole("img", { name: "Difference" })).toBeVisible();
    await expect(viewer.getByRole("status")).toContainText("1 changed");
    await expect(viewer.getByRole("status")).toContainText("Scaled previews");
    await expect(viewer).toContainText("File bytes differ");
    await expect(viewer.getByRole("checkbox", { name: "Strict" })).toHaveCount(0);
    await viewer.getByRole("button", { name: "Text", exact: true }).click();
    await expect(viewer.getByRole("checkbox", { name: "Strict" })).toBeVisible();
  });

  test("CompareCraft table mode changes keys, headers and delimiters and resets for a new pair", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    await toolbar.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Compare as Table" }).click();
    const dialog = page.getByRole("dialog", { name: "Compare Files" });
    const button = (name: string) => dialog.getByRole("button", { name, exact: true });
    await expect(button("Table")).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.locator(".tchanged")).toHaveText(["50", "55"]);
    await dialog.getByRole("checkbox", { name: "Header row" }).check();
    await expect(dialog.getByRole("status")).toContainText("Headers differ");
    await button("Key column 2: Cost").click();
    await expect(dialog.getByRole("status")).toContainText("1 left only");
    await button("Match by content").click();
    await expect(dialog.locator(".tchanged")).toHaveText(["50", "55"]);
    await button("Semicolon").click();
    await button("Swap Sides").click();
    await button("Reload").click();
    await expect(dialog.locator(".tchanged")).toHaveText(["55", "50"]);
    await expect(button("Semicolon")).toHaveAttribute("aria-pressed", "true");
    await expect(button("Key column 1: ID").first()).toHaveAttribute("aria-pressed", "false");
    await button("Close comparison").click();
    await page.evaluate(() => { Object.assign(window, { tablePair: true }); });
    await toolbar.getByRole("button", { name: "Compare Files", exact: true }).click();
    await expect(dialog.getByRole("checkbox", { name: "Header row" })).not.toBeChecked();
    await expect(button("Key column 1: Col 1").first()).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.locator(".cc-text-meta").last()).toContainText("Tab");
    await button("Key column 2: Col 2").last().press("Enter");
    await expect(dialog.getByRole("status")).toContainText("1 left only");
    await expect(button("Key column 2: Col 2").last()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("CompareCraft detects a binary pair and retains hex options across swap and reload", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await page.evaluate(() => { Object.assign(window, { binaryPair: true }); });
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    await bar(page).getByRole("button", { name: /^Compare Files/ }).click();
    const viewer = page.getByRole("dialog", { name: "Compare Files" });
    const button = (name: string) => viewer.getByRole("button", { name, exact: true });
    await expect(button("Auto")).toHaveAttribute("aria-pressed", "true");
    await expect(viewer.getByRole("status")).toContainText("1 right only");
    await expect(viewer.locator(".hbytes .horph")).toHaveText("FF");
    await expect(viewer.getByRole("checkbox", { name: "Strict" })).toHaveCount(0);
    await button("Text").click();
    await expect(viewer.getByRole("alert")).toContainText("cannot be displayed as text");
    await button("Hex").click();
    await button("Fast").click();
    await button("Swap Sides").click();
    await expect(viewer.getByRole("status")).toContainText("1 left only");
    await button("Reload").click();
    await expect(button("Fast")).toHaveAttribute("aria-pressed", "true");
    await expect(button("Hex")).toHaveAttribute("aria-pressed", "true");
    await expect(viewer.getByRole("region", { name: "/work/other/readme.md" }).locator(".hbytes .horph")).toHaveText("FF");
  });

  test("Compare as Hex overrides a text pair without changing future automatic comparisons", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    await toolbar.getByRole("button", { name: "Comparison options" }).click();
    const hex = page.getByRole("menuitem", { name: "Compare as Hex" });
    await hex.click();
    const viewer = page.getByRole("dialog", { name: "Compare Files" });
    await expect(viewer.getByRole("group", { name: "Hex alignment" })).toBeVisible();
    await viewer.getByRole("button", { name: "Text", exact: true }).click();
    await expect(viewer.getByRole("checkbox", { name: "Strict" })).toBeVisible();
    await viewer.getByRole("button", { name: "Close comparison" }).click();
    await toolbar.getByRole("button", { name: "Compare Files", exact: true }).click();
    await expect(viewer.getByRole("button", { name: "Auto" })).toHaveAttribute("aria-pressed", "true");
    await expect(viewer.getByText("Hello", { exact: true })).toBeVisible();
  });

  test("CompareCraft keeps the docked result when window creation fails and opens dedicated help", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    await bar(page).getByRole("button", { name: /^Compare Files/ }).click();
    const viewer = page.getByRole("dialog", { name: "Compare Files" });
    await viewer.getByRole("button", { name: "Next difference" }).click();
    await viewer.getByRole("button", { name: "Pop Out" }).click();
    await expect(page.getByLabel("Notifications")).toContainText("available inside Tycho");
    await expect(viewer.getByRole("status")).toContainText("Difference 2 of 2");
    const help = viewer.getByRole("button", { name: "Open comparison help" });
    await help.click();
    const manual = page.getByRole("dialog", { name: "User Manual" });
    await expect(manual.getByRole("heading", { name: "CompareCraft", exact: true })).toBeVisible();
    await expect(manual.getByRole("heading", { name: "Pop Out and Dock Back" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(help).toBeFocused();
  });

  test("CompareCraft acknowledges moves, remembers location and ignores a retired renderer", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await page.evaluate(() => {
      type Owner = { onmessage: (value: { kind: string; position?: unknown }) => void };
      const bridge = (window as typeof window & {
        __TAURI_INTERNALS__: {
          invoke: (command: string, args: { owner: Owner; control: string }) => Promise<unknown>;
          transformCallback: () => number;
        };
      }).__TAURI_INTERNALS__;
      const invoke = bridge.invoke;
      const owners: Owner[] = [];
      bridge.transformCallback = () => 123;
      bridge.invoke = async (command, args) => {
        if (command === "present_comparison_window") {
          owners.push(args.owner);
          return;
        }
        if (command === "control_comparison_window") {
          if (args.control === "dock") {
            owners[owners.length - 1]?.onmessage({ kind: "dock", position: { difference: 1, top: 0, left: 0, right: 0 } });
          }
          return;
        }
        return invoke(command, args);
      };
      Object.assign(window, { owners });
    });
    const send = (index: number, kind: string) => page.evaluate(({ index, kind }) => {
      const state = window as typeof window & { owners: Array<{ onmessage: (action: { kind: string }) => void }> };
      state.owners[index].onmessage({ kind });
    }, { index, kind });
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    const options = toolbar.getByRole("button", { name: "Comparison options" });
    await options.click();
    await page.getByRole("menuitem", { name: "Customize Compare…" }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("button", { name: "Open comparisons in" }).click();
    await page.getByRole("option", { name: "Remember last location" }).click();
    await settings.getByRole("button", { name: "Apply", exact: true }).click();
    await page.keyboard.press("Escape");
    await row(page, "primary", "a.txt").click();
    await row(page, "secondary", "readme.md").click();
    const compare = toolbar.getByRole("button", { name: "Compare Files" });
    await compare.click();
    const viewer = page.getByRole("dialog", { name: "Compare Files" });
    await viewer.getByRole("button", { name: "Pop Out" }).click();
    await expect(viewer).toBeVisible();
    await send(0, "ready");
    await expect(viewer).toBeHidden();
    await send(0, "close");
    await compare.click();
    await expect.poll(() => page.evaluate(() => (window as typeof window & { owners: unknown[] }).owners.length)).toBe(2);
    await send(1, "ready");
    await send(0, "close");
    await options.click();
    await page.getByRole("menuitem", { name: "Dock Back" }).click();
    await expect(viewer.getByRole("status")).toContainText("Difference 2 of 2");
    await page.keyboard.press("Escape");
    await compare.click();
    await expect(viewer).toBeVisible();
  });

  test("CompareCraft offers an explicit byte check without losing folder marks", async ({ page }) => {
    await splitWithSecondaryAtOther(page);
    await row(page, "primary", "b.txt").click();
    await row(page, "secondary", "readme.md").click();
    const toolbar = page.getByRole("toolbar", { name: "Main toolbar" });
    await expect(toolbar.getByRole("button", { name: "Compare Files" })).toBeEnabled();
    await toolbar.getByRole("button", { name: "Comparison options" }).click();
    await page.getByRole("menuitem", { name: "Compare Folders" }).click();
    await expect(page.getByRole("dialog", { name: "Compare Folders" })).toBeVisible();
    await page.keyboard.press("Escape");
    await bar(page).getByRole("button", { name: /^Compare Files/ }).click();
    const dialog = page.getByRole("dialog", { name: "Compare Files" });
    await expect(dialog.getByRole("alert")).toContainText("too large");
    await dialog.getByRole("button", { name: "Quick Compare" }).click();
    await expect(dialog).toContainText("The files differ in size.");
    await page.keyboard.press("Escape");
    await expect(toolbar.getByRole("button", { name: "Exit comparison" })).toBeVisible();
  });
});
