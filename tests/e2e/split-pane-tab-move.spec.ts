import { expect, test, type Page } from "@playwright/test";

/**
 * Cross-pane tab move: dragging a tab (or using the tab-strip context menu's
 * "Move to other pane" action) between the primary and secondary split
 * panes, including the pane-emptying rule — moving the last tab out of the
 * secondary pane closes the split, and moving the last tab out of the
 * primary pane promotes the secondary pane's tabs to become the new
 * primary.
 */
async function installMockTauri(page: Page, openPaths: string[]) {
  await page.addInitScript((paths) => {
    localStorage.setItem(
      "tycho:workspace-state",
      JSON.stringify({
        version: 1,
        openPaths: paths,
        activePath: paths[paths.length - 1],
        selectedPath: paths[paths.length - 1],
      }),
    );

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return { name: "root", path: rootPath, isDirectory: true, children: [] };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        return { path, entries: [] };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  }, openPaths);
}

/** Simulates the app's manual mousedown/mousemove/mouseup tab-drag gesture. */
async function dragTab(
  page: Page,
  source: ReturnType<Page["locator"]>,
  target: ReturnType<Page["locator"]>,
  targetOffsetFraction: number,
) {
  const sourceBox = await source.boundingBox();
  const targetBox = await target.boundingBox();
  if (!sourceBox || !targetBox) throw new Error("Missing bounding box");

  await page.mouse.move(
    sourceBox.x + sourceBox.width / 2,
    sourceBox.y + sourceBox.height / 2,
  );
  await page.mouse.down();
  // Small initial move to clear the 5px drag threshold.
  await page.mouse.move(
    sourceBox.x + sourceBox.width / 2 + 10,
    sourceBox.y + sourceBox.height / 2,
    { steps: 3 },
  );
  await page.mouse.move(
    targetBox.x + targetBox.width * targetOffsetFraction,
    targetBox.y + targetBox.height / 2,
    { steps: 5 },
  );
  await page.mouse.up();
}

test("drags a tab from the secondary pane into a specific position in the primary pane", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(1);

  // Add a second tab to the secondary pane so its "last tab" isn't being moved.
  await page.locator(".split-pane-tab-add").click();
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(2);

  const secondaryTab = page
    .locator('[data-pane="secondary"] .file-list-tab')
    .first();
  const primaryFirstTab = page
    .locator('[data-pane="primary"] .file-list-tab')
    .first();

  await dragTab(page, secondaryTab, primaryFirstTab, 0.1); // drop "before" the first primary tab

  await expect(page.locator('[data-pane="primary"] .file-list-tab')).toHaveCount(3);
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(1);
  // Moved tab should now be the first tab in the primary pane's strip.
  await expect(
    page.locator('[data-pane="primary"] .file-list-tab').first(),
  ).toContainText("beta");
});

test("creates a new tab from the primary pane plus button", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha"]);
  await page.goto("/");

  const primary = page.locator('[data-pane="primary"]');
  await expect(primary.locator(".file-list-tab")).toHaveCount(1);
  await expect(
    primary.getByRole("button", { name: "New primary tab" }),
  ).toBeVisible();

  await primary.getByRole("button", { name: "New primary tab" }).click();

  await expect(primary.locator(".file-list-tab")).toHaveCount(2);
  await expect(
    primary.locator('.file-list-tab[aria-selected="true"]'),
  ).toHaveCount(1);
});

test("closes the split when the last tab is dragged out of the secondary pane", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();
  await expect(page.locator(".split-pane")).toBeVisible();
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(1);

  const secondaryTab = page.locator('[data-pane="secondary"] .file-list-tab').first();
  const primaryFirstTab = page.locator('[data-pane="primary"] .file-list-tab').first();

  await dragTab(page, secondaryTab, primaryFirstTab, 0.9); // drop "after"

  await expect(page.locator(".split-pane")).toHaveCount(0);
  await expect(page.locator('[data-pane="primary"] .file-list-tab')).toHaveCount(3);
});

test("promotes the secondary pane when the last tab is dragged out of the primary pane", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha"]);
  await page.goto("/");

  await expect(page.locator('[data-pane="primary"] .file-list-tab')).toHaveCount(1);

  await page.locator('[title="Split vertically"]').click();
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(1);
  await page.locator(".split-pane-tab-add").click();
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(2);

  const primaryOnlyTab = page.locator('[data-pane="primary"] .file-list-tab').first();
  const secondaryFirstTab = page.locator('[data-pane="secondary"] .file-list-tab').first();

  await dragTab(page, primaryOnlyTab, secondaryFirstTab, 0.9); // drop "after"

  // Split closes and the promoted former-secondary tabs become primary's.
  await expect(page.locator(".split-pane")).toHaveCount(0);
  await expect(page.locator('[data-pane="primary"] .file-list-tab')).toHaveCount(3);
});

test("shows a close button on the last primary tab while split, and promotes secondary when closed", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha"]);
  await page.goto("/");

  await expect(page.locator('[data-pane="primary"] .file-list-tab')).toHaveCount(1);

  await page.locator('[title="Split vertically"]').click();
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(1);

  const lastPrimaryTab = page.locator('[data-pane="primary"] .file-list-tab').first();
  const closeButton = lastPrimaryTab.locator(".file-list-tab-close");
  await expect(closeButton).toBeVisible();

  await closeButton.click();

  // Split closes and the promoted former-secondary tab becomes primary's.
  await expect(page.locator(".split-pane")).toHaveCount(0);
  await expect(page.locator('[data-pane="primary"] .file-list-tab')).toHaveCount(1);
  await expect(
    page.locator('[data-pane="primary"] .file-list-tab').first(),
  ).toHaveAttribute("title", "/alpha");
});

test("moves a tab to the other pane via the tab-strip context menu", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  await page.locator('[title="Split vertically"]').click();
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(1);
  await expect(page.locator('[data-pane="primary"] .file-list-tab')).toHaveCount(2);

  await page
    .locator('[data-pane="primary"] .file-list-tab')
    .first()
    .click({ button: "right" });
  await page.getByText("Move to Secondary Pane").click();

  await expect(page.locator('[data-pane="primary"] .file-list-tab')).toHaveCount(1);
  await expect(page.locator('[data-pane="secondary"] .file-list-tab')).toHaveCount(2);
});
