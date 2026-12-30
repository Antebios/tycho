import { expect, test } from "@playwright/test";
import { openSettings } from "./helpers/settings";

const photoPath = `/pictures/${"long path/".repeat(12)}coast.png`;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.addInitScript((photo) => {
    const key = "tycho:workspace-state";
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({
        version: 9,
        tabs: [{ id: "left", path: "/one" }],
        activeTabId: "left",
        selectedPath: "/one",
        split: {
          orientation: "vertical", splitRatio: 0.5, focusedPane: "primary",
          tabs: [{ id: "right", path: "/two" }], activeTabId: "right",
        },
        libraries: [
          { id: "work", label: "Work", members: ["/three/report.txt", "/missing/report.txt"] },
          { id: "photos", label: "Photos", members: [
            photo, "/four/broken.jpg", ...Array.from({ length: 25 }, (_, i) => `/pics/item-${i}.txt`), "/pics/end.png",
          ] },
        ],
        libraryPanel: { enabled: true, selectedId: "work" },
      }));
    }
    const entry = (path: string) => ({
      name: path.split("/").pop(), path, size: 10, isDirectory: false, modified: 1,
    });
    const copied: string[] = [];
    const thumbnails: string[] = [];
    let callbackId = 0;
    (window as any).__thumbnailRequests = thumbnails;
    (window as any).__transfers = [];
    (window as any).__TAURI_INTERNALS__ = {
      transformCallback: () => ++callbackId,
      invoke: async (cmd: string, args: any) => {
        if (cmd === "plugin:event|listen") return 1;
        if (cmd === "sync_directory_watches") return { unavailablePaths: [] };
        if (cmd === "list_directory") {
          const extra = copied.filter((path) => path.startsWith(`${args.path}/`));
          if (sessionStorage.getItem("images")) extra.push(`${args.path}/sun.png`, `${args.path}/tree.png`);
          return { path: args.path, entries: [entry(`${args.path}/report.txt`), ...extra.map(entry)] };
        }
        if (cmd === "list_paths") {
          document.documentElement.dataset.lastLibraryRead = String(args.paths.length);
          return { path: "", entries: args.paths.filter((p: string) => !p.startsWith("/missing")).map(entry) };
        }
        if (cmd === "get_thumbnail" || (cmd === "read_file_preview" && /^\/(one|two)\/.*\.png$/.test(args.path))) {
          if (cmd === "get_thumbnail") thumbnails.push(args.path);
          if (args.path.endsWith(".jpg")) return { kind: "unsupported", reason: "Not an image" };
          return {
            kind: "image", width: 1, height: 1,
            dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
          };
        }
        if (cmd === "read_file_preview") return { kind: "text", content: `Preview of ${args.path}`, truncated: false };
        if (cmd === "selection_identities") {
          (window as any).__captured = args.paths;
          return args.paths;
        }
        if (cmd === "inspect_file_transfers") {
          return args.sourcePaths.map((source: string) => ({
            expected: { source, directory: args.targetDirectory, target: null }, conflict: null,
          }));
        }
        if (cmd === "execute_file_operation") {
          (window as any).__mutated = true;
          (window as any).__transfers.push(args.operation);
          const { sourcePath, targetDirectory, kind } = args.operation;
          const targetPath = `${targetDirectory}/${sourcePath.split("/").pop()}`;
          copied.push(targetPath);
          return { success: true, skipped: false, operation: kind, sourcePath, targetPath, error: null };
        }
        throw new Error(`Unsupported command: ${cmd}`);
      },
    };
  }, photoPath);
  await page.goto("/");
});

test("Library and Preview are ordinary tabs; browsing images and collecting never changes tabs", async ({ page }) => {
  await page.evaluate(() => sessionStorage.setItem("images", "yes"));
  await page.reload();
  const panel = page.locator(".grid-right .library-view");
  const button = page.locator('.activity-bar [aria-label="Library"]');
  await expect(page.getByRole("tab", { name: "Library" })).toHaveAttribute("aria-selected", "true");
  await panel.getByLabel("Library actions").click();
  await panel.getByRole("menuitem", { name: "Close Library panel" }).click();
  await expect(panel).toHaveCount(0);
  await button.click();
  await page.getByRole("tab", { name: "Preview" }).click();
  const preview = page.locator(".grid-right .preview-image");
  const row = (pane: string, name: string) =>
    page.locator(`[data-pane="${pane}"] tbody [data-file-entry]`).filter({ hasText: name });
  await row("primary", "sun.png").click();
  await expect(preview).toHaveAttribute("alt", "sun.png");
  await page.setViewportSize({ width: 720, height: 480 });
  await page.keyboard.press("ArrowDown");
  await expect(preview).toHaveAttribute("alt", "tree.png");
  await row("secondary", "sun.png").click();
  await expect(preview).toHaveAttribute("alt", "sun.png");
  await page.getByRole("button", { name: "Collect", exact: true }).click();
  await expect(row("secondary", "sun.png").getByLabel("In Library: Work")).toBeVisible();
  await expect(preview).toBeVisible();
  await expect(page.locator(".grid-library, .library-strip, .library-view")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".grid-right .preview-panel")).toBeVisible();
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.getByRole("tab", { name: "Library" }).click();
  await expect(panel.getByLabel("/two/sun.png", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("menuitem", { name: "Toggle Library Panel" }).click();
  await expect(page.locator(".grid-right .panel")).toHaveCount(0);
});

test("a legacy Library flag never overrides an open Preview or a subsequent close", async ({ page }) => {
  await expect(page.locator(".library-view")).toBeVisible();
  await page.evaluate(() => {
    const layout = JSON.parse(localStorage.getItem("tycho:panel-state")!);
    delete layout.moduleDock.library;
    delete layout.preferredSide;
    layout.activeByDock.right = "preview";
    localStorage.setItem("tycho:panel-state", JSON.stringify(layout));
  });
  await page.reload();
  await expect(page.locator(".grid-right .preview-panel")).toBeVisible();
  await page.locator(".grid-right").getByLabel("Collapse panel").click();
  await page.reload();
  await expect(page.locator(".grid-right")).toHaveClass(/is-closed/);
  await expect(page.getByRole("button", { name: "Collect", exact: true })).toHaveAttribute("title", /Work/);
});

test("moving Library to Primary and Bottom preserves Preview and survives restart", async ({ page }) => {
  const icon = page.locator('.activity-bar [aria-label="Library"]');
  await page.locator('.activity-bar [aria-label="Preview"]').click();
  await icon.click({ button: "right" });
  await page.getByRole("button", { name: "Move to Primary (Left)" }).click();
  await expect(page.locator(".grid-left .library-view")).toBeVisible();
  await expect(page.locator(".grid-right .preview-panel")).toBeVisible();
  await page.locator(".grid-left").getByLabel("Dock bottom").click();
  await page.reload();
  await expect(page.locator('[data-dock="bottom"] [aria-label="Library"]')).toBeVisible();
  await expect(page.locator(".grid-bottom").getByRole("tab", { name: "Library" })).toHaveAttribute("aria-selected", "true");
  await page.locator(".grid-bottom").getByLabel("/three/report.txt", { exact: true }).click();
  expect(await page.locator(".grid-bottom .library-members").evaluate(el => el.clientHeight)).toBeGreaterThan(40);
  await page.locator('[data-pane="primary"] tbody [data-file-entry]').click();
  await expect(page.locator(".grid-right .preview-text")).toContainText("/one/report.txt");
  await expect(page.locator(".grid-bottom .library-view")).toBeVisible();
});

test("panel feedback settings persist and distinguish tucked, hidden and visible Library tabs", async ({ page }) => {
  const explorer = page.locator('.activity-btn[aria-label="Explorer"]');
  const library = page.locator('.activity-btn[aria-label="Library"]');
  const collect = page.getByRole("button", { name: "Collect", exact: true });
  const diamond = page.getByLabel("In Library: Work");
  const dialog = page.locator(".settings-dialog");
  const settings = async () => {
    await openSettings(page);
    await dialog.getByText("Activity Bar", { exact: true }).click();
  };
  const choose = async (name: string, value: string) => {
    await dialog.getByLabel(name, { exact: true }).click();
    await page.getByRole("option", { name: value, exact: true }).click();
  };
  await page.locator('[data-pane="primary"] tbody [data-file-entry]').click();
  await collect.click();
  await page.setViewportSize({ width: 720, height: 600 });
  await expect(explorer).toHaveClass(/is-tucked/);
  await expect(explorer).toHaveAttribute("title", /Temporarily tucked/);
  await settings();
  await choose("Narrow windows", "Keep both sidebars open");
  await choose("Collect button", "Only when Library is visible");
  await choose("Library membership diamonds", "Only when Library is visible");
  await dialog.getByRole("checkbox", { name: /hollow dot/ }).uncheck();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(explorer).toHaveAttribute("aria-pressed", "true");
  await expect(library).toHaveAttribute("aria-pressed", "true");
  await expect(collect).toBeVisible();
  await expect(diamond).toBeVisible();
  await page.locator('.activity-bar [aria-label="Preview"]').click();
  await expect(collect).toHaveCount(0);
  await expect(diamond).toHaveCount(0);
  await settings();
  await choose("Narrow windows", "Prioritize folder space");
  await choose("Library membership diamonds", "Never");
  await page.keyboard.press("Escape");
  await expect(explorer).toHaveAttribute("title", /Temporarily tucked/);
  await expect(explorer).not.toHaveClass(/is-tucked/);
  await expect(page.locator(".grid-left .panel, .grid-right .panel")).toHaveCount(0);
  await library.click();
  await expect(collect).toBeVisible();
  await expect(diamond).toHaveCount(0);
  await library.click();
  await expect(library).toHaveAttribute("title", "Library");
  await expect(collect).toHaveCount(0);
});

test("hiding or changing the Library icon does not change the active Library", async ({ page }) => {
  await openSettings(page);
  const dialog = page.locator(".settings-dialog");
  await dialog.getByText("Activity Bar", { exact: true }).click();
  await dialog.getByLabel("Move Library up").click();
  await expect(dialog.getByLabel("Move Library down")).toBeEnabled();
  await dialog.getByLabel("Icon for Library").click();
  await page.getByRole("option", { name: "bookmark" }).click();
  await dialog.getByRole("checkbox", { name: "Library", exact: true }).uncheck();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.getByLabel("Active Library")).toContainText("Work");
  await expect(page.locator('.activity-bar [aria-label="Library"]')).toHaveCount(0);
  await openSettings(page);
  await dialog.getByText("Activity Bar", { exact: true }).click();
  await expect(dialog.getByLabel("Icon for Library")).toHaveText("bookmark");
});

test("gathers both panes by full path and locates or removes only the chosen reference", async ({ page }) => {
  const panel = page.getByRole("region", { name: "Library", exact: true });
  await expect(panel.getByRole("heading", { name: "Library" })).toBeVisible();
  await expect(panel.getByText("Missing or unavailable")).toBeVisible();
  await expect(panel.getByLabel("/missing/report.txt", { exact: true })).toBeDisabled();
  await expect(panel.getByText("10 B · References only")).toBeVisible();
  const primary = page.locator('[data-pane="primary"] tbody [data-file-entry]');
  const secondary = page.locator('[data-pane="secondary"] tbody [data-file-entry]');
  await primary.click();
  await panel.getByRole("button", { name: "Add selection" }).click();
  await panel.getByRole("button", { name: "Add selection" }).click();
  await secondary.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Add to Library" }).click();
  await page.getByRole("menuitem", { name: "Work", exact: true }).click();
  await expect(panel.locator("li")).toHaveCount(4);
  for (const row of [primary, secondary]) {
    await expect(row.getByLabel("In Library: Work")).toBeVisible();
  }
  await panel.getByLabel("Remove reference: /one/report.txt").click();
  await expect(primary.getByLabel("In Library: Work")).toHaveCount(0);
  await expect(primary).toBeVisible();
  await expect(secondary).toHaveClass(/selected/);
  await panel.getByLabel("/three/report.txt", { exact: true }).press("Enter");
  await panel.getByRole("button", { name: "Locate" }).click();
  await expect(page.locator('[data-pane="secondary"] .file-list-breadcrumb-segment.is-current')).toHaveText("three");
  await expect(secondary).toHaveClass(/selected/);
  expect(await page.evaluate(() => (window as any).__mutated)).toBeFalsy();
  await page.reload();
  await expect(panel.locator("li")).toHaveCount(3);
});

test("new Library from a pane can be cancelled; profile changes swap collections, not panels", async ({ page }) => {
  const primary = page.locator('[data-pane="primary"] tbody [data-file-entry]');
  const panel = page.getByRole("region", { name: "Library", exact: true });
  await openSettings(page);
  const settings = page.locator(".settings-dialog");
  await settings.getByText("Activity Bar", { exact: true }).click();
  await settings.getByLabel("Library membership diamonds").click();
  await page.getByRole("option", { name: "Never", exact: true }).click();
  await page.keyboard.press("Escape");
  const create = async () => {
    await primary.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Add to Library" }).click();
    await page.getByRole("menuitem", { name: "New Library…" }).click();
    await page.getByLabel("Library name").fill("Research");
  };
  await create();
  await page.keyboard.press("Escape");
  await expect(panel.getByLabel("Active Library")).toContainText("Work");
  await create();
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(panel.getByLabel("Active Library")).toContainText("Research");
  await page.getByRole("button", { name: "Workspace profile switcher" }).click();
  await page.locator(".header-profile-switcher-menu-item", { hasText: "Manage Profiles..." }).click();
  const profiles = page.locator(".manage-profiles-dialog");
  await profiles.locator(".manage-profiles-new-input").fill("Other");
  await profiles.getByRole("button", { name: "New Empty Profile" }).click();
  const switchTo = (name: string) => profiles.locator(`[data-profile-name="${name}"]`)
    .getByRole("button", { name: "Switch", exact: true }).click();
  await switchTo("Other");
  await expect(panel.getByLabel("Active Library")).toContainText("No Libraries");
  const diamonds = () => page.evaluate(() => JSON.parse(localStorage.getItem("tycho:settings")!).panelVisibility.diamonds);
  await expect.poll(diamonds).toBe("active");
  await switchTo("Default");
  await expect.poll(diamonds).toBe("never");
  await expect(panel.getByLabel("Active Library")).toContainText("Research");
  await expect(panel.locator("li")).toHaveCount(1);
});

test("large Library limits mounted references and keeps selection and totals while scrolling", async ({ page }) => {
  await page.evaluate(() => {
    const workspace = JSON.parse(localStorage.getItem("tycho:workspace-state")!);
    workspace.libraries[0].members = Array.from({ length: 10000 }, (_, i) => `/work/${i}.txt`);
    localStorage.setItem("tycho:workspace-state", JSON.stringify(workspace));
    localStorage.removeItem("tycho:workspace-profiles");
  });
  await page.reload();
  const panel = page.getByRole("region", { name: "Library", exact: true });
  const members = panel.locator(".library-members");
  await expect(panel.locator(".library-footer")).toContainText("References only");
  await panel.getByLabel("/work/0.txt", { exact: true }).click();
  expect(await members.locator("li").count()).toBeLessThan(64);
  const total = await panel.locator(".library-footer").innerText();
  await members.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await panel.getByLabel("/work/9999.txt", { exact: true }).click({ modifiers: ["Control"] });
  await expect(panel.getByText("2 in Library")).toBeVisible();
  await expect(panel.locator(".library-footer")).toHaveText(total);
  await members.evaluate(el => { el.scrollTop = 0; });
  await expect(panel.getByLabel("/work/0.txt", { exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-pane="primary"] tbody [data-file-entry]').click();
  await panel.getByRole("button", { name: "Add selection" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-last-library-read", "1");
  await panel.getByLabel("Library actions").click();
  await panel.getByRole("menuitem", { name: "Refresh Library" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-last-library-read", "10001");
});

test("Library picker loads nearby thumbnails, retains full paths and opens the active collection", async ({ page }) => {
  const panel = page.getByRole("region", { name: "Library", exact: true });
  await panel.getByLabel("Active Library").click();
  await page.getByRole("option", { name: "Photos" }).click();
  const photo = panel.getByRole("button", { name: photoPath, exact: true });
  await expect(photo.locator("img.thumbnail-preview-image")).toBeVisible();
  await expect(photo).toHaveAttribute("title", photoPath);
  await expect(panel.getByText("280 B · References only")).toBeVisible();
  await expect(panel.getByLabel("/four/broken.jpg", { exact: true }).locator(".thumbnail-preview-glyph")).toBeVisible();
  expect(await photo.locator(".library-origin").evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  await expect.poll(() => page.evaluate(() => [...(window as any).__thumbnailRequests].sort()))
    .toEqual(["/four/broken.jpg", photoPath]);
  await panel.getByLabel("/pics/end.png", { exact: true }).scrollIntoViewIfNeeded();
  await expect(panel.locator("img.thumbnail-preview-image")).toHaveCount(2);
  await page.locator('[data-pane="secondary"] tbody [data-file-entry]').click();
  await panel.getByLabel("Open Library in pane").click();
  await expect(page.locator('[data-pane="secondary"] tbody [data-file-entry]')).toHaveCount(28);
  await expect(page.locator('[data-pane="primary"] tbody [data-file-entry]')).toHaveCount(1);
});

test("the Library menu is keyboard accessible and a new empty Library clears only the panel selection", async ({ page }) => {
  const panel = page.getByRole("region", { name: "Library", exact: true });
  const row = page.locator('[data-pane="primary"] tbody [data-file-entry]');
  await row.click();
  await panel.getByLabel("/three/report.txt", { exact: true }).press("Enter");
  await expect(panel.getByText("1 in Library")).toBeVisible();
  const actions = panel.getByRole("button", { name: "Library actions" });
  await actions.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(panel.getByRole("menuitem", { name: "Refresh Library" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(actions).toBeFocused();
  await panel.getByLabel("New Library").click();
  await page.getByLabel("Library name").fill("Empty");
  await page.getByLabel("Library name").press("Enter");
  await expect(panel.getByText(/No references yet/)).toBeVisible();
  await expect(panel.getByText("0 B · References only")).toBeVisible();
  await expect(panel.getByLabel("Review members")).toHaveCount(0);
  await expect(row).toHaveClass(/selected/);
  await panel.getByRole("button", { name: "Add selection" }).click();
  await expect(panel.getByLabel("/one/report.txt", { exact: true })).toBeEnabled();
});

test("no Libraries offers to create a named collection from the focused pane without moving files", async ({ page }) => {
  await page.evaluate(() => {
    const workspace = JSON.parse(localStorage.getItem("tycho:workspace-state")!);
    workspace.libraries = [];
    workspace.libraryPanel.selectedId = null;
    localStorage.setItem("tycho:workspace-state", JSON.stringify(workspace));
    localStorage.removeItem("tycho:workspace-profiles");
  });
  await page.reload();
  const panel = page.getByRole("region", { name: "Library", exact: true });
  await expect(panel.getByLabel("Active Library")).toContainText("No Libraries");
  await expect(panel.getByRole("button", { name: "Create Library", exact: true })).toBeEnabled();
  const secondary = page.locator('[data-pane="secondary"] tbody [data-file-entry]');
  await secondary.click();
  await panel.getByRole("button", { name: "Create Library with selection (1)" }).click();
  const prompt = page.getByRole("dialog", { name: "New Library" });
  await expect(prompt).toContainText("1 reference.");
  await prompt.getByLabel("Library name").fill("First");
  await prompt.getByRole("button", { name: "Create" }).click();
  await expect(panel.getByLabel("/two/report.txt", { exact: true })).toBeEnabled();
  await expect(secondary).toHaveClass(/selected/);
  expect(await page.evaluate(() => (window as any).__mutated)).toBeFalsy();
});

test("Review and Copy to use only selected references and preserve both panes and selection recall", async ({ page }) => {
  const panel = page.getByRole("region", { name: "Library", exact: true });
  const primary = page.locator('[data-pane="primary"] tbody [data-file-entry]').filter({ hasText: "report.txt" });
  const secondary = page.locator('[data-pane="secondary"] tbody [data-file-entry]');
  await primary.click();
  await secondary.click();
  await panel.getByLabel("Active Library").click();
  await page.getByRole("option", { name: "Photos" }).click();
  await panel.getByLabel(photoPath, { exact: true }).click();
  const other = panel.getByLabel("/four/broken.jpg", { exact: true });
  await other.click({ modifiers: ["Control"] });
  await expect(panel.getByText("2 in Library")).toBeVisible();
  const review = panel.getByLabel("Review members");
  await review.click();
  const viewer = page.getByRole("dialog", { name: "Review selection" });
  await expect(viewer).toContainText(`Preview of ${photoPath}`);
  await page.keyboard.press("ArrowRight");
  await expect(viewer).toContainText("Preview of /four/broken.jpg");
  await page.keyboard.press("Escape");
  await expect(review).toBeFocused();
  const copy = panel.getByRole("button", { name: "Copy to…" });
  await copy.click();
  const dialog = page.getByRole("dialog", { name: "Copy To" });
  await expect(dialog.locator(".transfer-dialog-chip")).toHaveText(["coast.png", "broken.jpg"]);
  await page.keyboard.press("Escape");
  await expect(copy).toBeFocused();
  await other.press("Control+Space");
  await expect(other).toHaveAttribute("aria-pressed", "false");
  await copy.click();
  await expect(dialog).toContainText("Copy 1 item from Library: Photos");
  await expect(dialog.locator(".transfer-dialog-chip")).toHaveText("coast.png");
  await expect(dialog.getByLabel("Destination folder")).toHaveValue("/one");
  await dialog.getByLabel("Destination folder").press("Enter");
  await expect(page.locator('[data-pane="primary"] tbody [data-file-entry]').filter({ hasText: "coast.png" })).toBeVisible();
  expect(await page.evaluate(() => (window as any).__transfers)).toEqual([
    expect.objectContaining({ kind: "copy", sourcePath: photoPath, targetDirectory: "/one" }),
  ]);
  expect(await page.evaluate(() => (window as any).__captured)).toBeUndefined();
  await expect(primary).toHaveAttribute("aria-selected", "true");
  await expect(secondary).toHaveClass(/selected/);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("menuitem", { name: "Copy To..." }).click();
  await expect(dialog.locator(".transfer-dialog-chip")).toHaveText("report.txt");
  await expect(dialog).toContainText("Copy 1 item from /two");
});
