import { expect, test, type Page } from "@playwright/test";

/**
 * Pane-scoped commands: the secondary split pane must be a first-class
 * citizen. Its rows get the same context menu as the primary pane, and the
 * global keyboard shortcuts (Ctrl+T, Delete, F2) act on whichever pane holds
 * focus rather than always targeting the primary pane.
 */

type FsEntry = { name: string; isDirectory: boolean; size: number; modified: number };

async function installMockTauri(
  page: Page,
  providers: { gnomeGio?: boolean; kdeServices?: boolean } = {},
) {
  await page.addInitScript((providers) => {
    const fs = new Map<string, FsEntry[]>();

    const normalize = (path: string) =>
      path.replace(/\\/g, "/").replace(/\/+$/, "") || "/";
    const join = (dir: string, name: string) => {
      const base = normalize(dir);
      return base === "/" ? `/${name}` : `${base}/${name}`;
    };
    const parentOf = (path: string) => {
      const p = normalize(path);
      if (p === "/") return null;
      const idx = p.lastIndexOf("/");
      return idx <= 0 ? "/" : p.slice(0, idx);
    };
    const leafOf = (path: string) => {
      const p = normalize(path);
      return p.slice(p.lastIndexOf("/") + 1);
    };

    fs.set("/", [
      { name: "docs", isDirectory: true, size: 0, modified: 1 },
      { name: "notes.txt", isDirectory: false, size: 120, modified: 2 },
      { name: "todo.txt", isDirectory: false, size: 70, modified: 3 },
    ]);
    fs.set("/docs", [
      { name: "readme.md", isDirectory: false, size: 20, modified: 4 },
    ]);

    const buildDirTree = (path: string): unknown => {
      const p = normalize(path);
      return {
        name: p === "/" ? "root" : leafOf(p),
        path: p,
        isDirectory: true,
        children: (fs.get(p) ?? [])
          .filter((e) => e.isDirectory)
          .map((e) => buildDirTree(join(p, e.name))),
      };
    };

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") return buildDirTree(args?.rootPath ?? "/");

      if (cmd === "list_directory") {
        const dir = normalize(args?.path ?? "/");
        const entries = (fs.get(dir) ?? []).map((entry) => ({
          name: entry.name,
          path: join(dir, entry.name),
          isDirectory: entry.isDirectory,
          size: entry.size,
          modified: entry.modified,
        }));
        entries.sort((a, b) =>
          a.isDirectory !== b.isDirectory
            ? Number(b.isDirectory) - Number(a.isDirectory)
            : a.name.localeCompare(b.name),
        );
        return { path: dir, entries };
      }

      if (cmd === "get_open_with_options") {
        return {
          supported: true,
          applications: [
            { id: "mock-editor", name: "Mock Editor", isDefault: true },
          ],
        };
      }

      if (cmd === "open_with_application") {
        (window as any).__lastOpenWithInvocation = args;
        return;
      }

      if (providers.gnomeGio && cmd === "get_gnome_gio_provider_status") {
        return { available: true, message: null };
      }

      if (providers.gnomeGio && cmd === "describe_gnome_gio_actions") {
        return {
          actions: [
            {
              providerId: "gnome-gio",
              title: "Harmless Viewer",
              enabled: true,
              invocationToken: "secondary-gio-token",
            },
          ],
        };
      }

      if (providers.gnomeGio && cmd === "invoke_gnome_gio_action") {
        (window as any).__lastGnomeGioInvocation = args;
        return { outcome: "invoked", message: null };
      }

      if (providers.kdeServices && cmd === "get_kde_service_provider_status") {
        return { available: true, message: null };
      }

      if (providers.kdeServices && cmd === "describe_kde_service_actions") {
        return {
          actions: [
            {
              providerId: "kde-services",
              title: "Create stale marker",
              enabled: true,
              invocationToken: "stale-kde-token",
            },
          ],
        };
      }

      if (providers.kdeServices && cmd === "invoke_kde_service_action") {
        ((window as any).__kdeInvocations ??= []).push(args);
        return {
          outcome: "unavailable",
          message:
            "This system action is no longer available. Open the menu again.",
        };
      }

      if (cmd === "execute_file_operation") {
        const operation = args?.operation;
        if (
          operation?.kind === "delete" ||
          operation?.kind === "permanentDelete"
        ) {
          const sourcePath = normalize(operation.path);
          const parent = parentOf(sourcePath) ?? "/";
          const name = leafOf(sourcePath);
          fs.set(
            parent,
            (fs.get(parent) ?? []).filter((entry) => entry.name !== name),
          );
          return {
            success: true,
            operation: operation.kind,
            sourcePath,
            targetPath: null,
            error: null,
          };
        }
        return {
          success: false,
          operation: operation?.kind ?? "unknown",
          sourcePath: null,
          targetPath: null,
          error: "Unsupported file operation",
        };
      }

      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  }, providers);
}

/** Opens the workspace at `/` and splits it so both panes are live. */
async function openSplitWorkspace(page: Page) {
  await installMockTauri(page);
  await page.goto("/");
  await expect(page.locator(".workspace-shell")).toBeVisible();

  await page.locator('[title="Split vertically"]').click();
  await expect(page.locator('[data-pane="secondary"]')).toBeVisible();
}

async function openSplitWorkspaceWithGnomeGio(page: Page) {
  await installMockTauri(page, { gnomeGio: true });
  await page.goto("/");
  await expect(page.locator(".workspace-shell")).toBeVisible();

  await page.locator('[title="Split vertically"]').click();
  await expect(page.locator('[data-pane="secondary"]')).toBeVisible();
}

async function openSplitWorkspaceWithKdeServices(page: Page) {
  await installMockTauri(page, { kdeServices: true });
  await page.goto("/");
  await expect(page.locator(".workspace-shell")).toBeVisible();

  await page.locator('[title="Split vertically"]').click();
  await expect(page.locator('[data-pane="secondary"]')).toBeVisible();
}

const secondaryRow = (page: Page, name: string) =>
  page
    .locator('[data-pane="secondary"] tbody [data-file-entry]')
    .filter({ hasText: name })
    .first();

const paneRow = (page: Page, pane: "primary" | "secondary", name: string) =>
  page
    .locator(`[data-pane="${pane}"] tbody [data-file-entry]`)
    .filter({ hasText: name })
    .first();

const visibleMenuItem = (page: Page, label: string | RegExp) =>
  page
    .locator(".tree-context-menu:visible [role='menuitem']")
    .filter({ hasText: label })
    .first();

test("secondary pane rows expose the same context menu commands as the primary pane", async ({
  page,
}) => {
  await openSplitWorkspace(page);

  // "Open in New Tab" only applies to directories, so right-click the folder
  // to assert the widest possible command set in one pass.
  const row = secondaryRow(page, "docs");
  await expect(row).toBeVisible();
  await row.dispatchEvent("contextmenu", { button: 2, clientX: 640, clientY: 260 });

  for (const label of [
    "Open in New Tab",
    "Copy",
    "Cut",
    "Paste Into Folder",
    "Rename",
    "Delete",
    "Delete Permanently",
    "Copy Path",
    "Copy Relative Path",
    "Copy as Name",
    "Properties",
  ]) {
    await expect(visibleMenuItem(page, label)).toBeVisible();
  }
});

test("secondary pane can add and remove a directory from Quick Access", async ({
  page,
}) => {
  await openSplitWorkspace(page);

  const row = secondaryRow(page, "docs");
  await row.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 640,
    clientY: 260,
  });
  await visibleMenuItem(page, /Add to (?:Quick Access|Favorites)/).click();

  await row.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 640,
    clientY: 260,
  });
  await expect(
    visibleMenuItem(page, /Remove from (?:Quick Access|Favorites)/),
  ).toBeVisible();
  await visibleMenuItem(page, /Remove from (?:Quick Access|Favorites)/).click();

  await row.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 640,
    clientY: 260,
  });
  await expect(
    visibleMenuItem(page, /Add to (?:Quick Access|Favorites)/),
  ).toBeVisible();
});

test("secondary pane routes batch rename and Open With through shared dialogs", async ({
  page,
}) => {
  await openSplitWorkspace(page);

  const notes = secondaryRow(page, "notes.txt");
  const todo = secondaryRow(page, "todo.txt");
  await notes.click();
  await todo.click({ modifiers: ["Control"] });
  await expect(notes).toHaveClass(/selected/);
  await expect(todo).toHaveClass(/selected/);
  await todo.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 640,
    clientY: 260,
  });
  await visibleMenuItem(page, "Rename 2 Items").click();
  const batchDialog = page.locator(".file-list-operation-dialog");
  await expect(batchDialog).toContainText("Batch Rename");
  const insertInput = batchDialog.getByLabel("Text to insert");
  await expect(insertInput).toBeFocused();
  const beforeExtension = batchDialog.getByRole("radio", {
    name: "Before extension",
  });
  await expect(beforeExtension).toBeChecked();
  const selectedPosition = beforeExtension.locator("+ span");
  await expect(selectedPosition).toHaveCSS("border-left-width", "1px");
  const selectedBorderColors = await selectedPosition.evaluate((element) => {
    const styles = getComputedStyle(element);
    return [
      styles.borderTopColor,
      styles.borderRightColor,
      styles.borderBottomColor,
      styles.borderLeftColor,
    ];
  });
  expect(new Set(selectedBorderColors).size).toBe(1);
  await expect(batchDialog).toContainText("notes.txt → notes_text.txt");

  const initialBox = await batchDialog.boundingBox();
  expect(initialBox).not.toBeNull();
  if (!initialBox) return;
  await page.mouse.move(
    initialBox.x + initialBox.width - 2,
    initialBox.y + initialBox.height - 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    initialBox.x + initialBox.width + 80,
    initialBox.y + initialBox.height - 2,
  );
  await page.mouse.up();
  const resizedBox = await batchDialog.boundingBox();
  expect(resizedBox?.width).toBeGreaterThan(initialBox.width + 40);

  await page
    .locator(".file-list-operation-dialog-overlay-batch-rename")
    .click({ position: { x: 4, y: 4 } });
  await expect(batchDialog).toBeVisible();

  await insertInput.fill("_help-draft");
  const helpButton = batchDialog.getByRole("button", {
    name: "Open Batch Rename help",
  });
  await helpButton.focus();
  await page.keyboard.press("Enter");
  const manual = page.getByRole("dialog", { name: "User Manual" });
  await expect(manual).toBeVisible();
  await expect(
    manual.getByRole("heading", { name: "Working with Files" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(manual).toBeHidden();
  await expect(batchDialog).toBeVisible();
  await expect(insertInput).toHaveValue("_help-draft");
  await expect(helpButton).toBeFocused();

  await insertInput.fill("_processed");
  await expect(
    batchDialog.locator(".file-list-batch-rename-preview strong"),
  ).toHaveText(["notes_processed.txt", "todo_processed.txt"]);
  await expect(
    batchDialog.locator(".file-list-batch-rename-preview mark"),
  ).toHaveText(["_processed", "_processed"]);
  await expect(
    batchDialog.getByRole("button", { name: "Rename Items" }),
  ).toBeEnabled();

  await batchDialog.getByLabel("Use regular expression").check();
  await expect(batchDialog).toContainText("Parentheses capture text");
  const replaceInput = batchDialog.getByLabel("Replace with");
  await replaceInput.fill("before-after");
  await replaceInput.evaluate((element: HTMLInputElement) =>
    element.setSelectionRange(7, 12),
  );
  await batchDialog.getByRole("button", { name: "$1", exact: true }).click();
  await expect(replaceInput).toHaveValue("before-$1");
  await expect(replaceInput).toBeFocused();

  await batchDialog.getByRole("button", { name: "Cancel" }).click();

  // Open With is a single-file action, so collapse the batch selection first.
  await notes.click();
  await notes.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 640,
    clientY: 260,
  });
  await visibleMenuItem(page, "Open With").click();
  const dialog = page.locator(".file-list-operation-dialog");
  await expect(dialog).toContainText("Open With");
  await expect(dialog).toContainText("Mock Editor");
  await dialog.locator("..").click({ position: { x: 4, y: 4 } });
  await expect(dialog).toBeVisible();
  const openWithHelpButton = dialog.getByRole("button", {
    name: "Open Open With help",
  });
  await openWithHelpButton.click();
  const openWithManual = page.getByRole("dialog", { name: "User Manual" });
  await expect(
    openWithManual.getByRole("heading", { name: "Working with Files" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(openWithHelpButton).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
});

test("secondary pane selects files by dragging a selection area", async ({ page }) => {
  await openSplitWorkspace(page);

  const secondary = page.locator('[data-pane="secondary"]');
  const wrap = secondary.locator(".file-list-table-wrap");
  const docs = secondaryRow(page, "docs");
  const todo = secondaryRow(page, "todo.txt");
  const firstRowBox = await docs.boundingBox();
  const lastRowBox = await todo.boundingBox();

  if (!firstRowBox || !lastRowBox) {
    throw new Error("Secondary file-list rows must be visible before marquee selection");
  }

  await wrap.dispatchEvent("pointerdown", {
    button: 0,
    clientX: firstRowBox.x + 2,
    clientY: firstRowBox.y - 3,
  });
  await page.evaluate(
    ({ clientX, clientY }) => {
      window.dispatchEvent(new PointerEvent("pointermove", { clientX, clientY }));
      window.dispatchEvent(new PointerEvent("pointerup", { clientX, clientY }));
    },
    {
      clientX: lastRowBox.x + lastRowBox.width - 2,
      clientY: lastRowBox.y + lastRowBox.height - 2,
    },
  );

  await expect(docs).toHaveClass(/selected/);
  await expect(secondaryRow(page, "notes.txt")).toHaveClass(/selected/);
  await expect(todo).toHaveClass(/selected/);
});

test("secondary pane launches a selected file through its GIO Open With provider", async ({
  page,
}) => {
  await openSplitWorkspaceWithGnomeGio(page);

  const notes = secondaryRow(page, "notes.txt");
  await notes.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 640,
    clientY: 260,
  });

  await page
    .locator(
      ".tree-context-menu:visible [role='menuitem'][aria-haspopup='menu']",
    )
    .filter({ hasText: "Open With" })
    .click();
  await visibleMenuItem(page, "Harmless Viewer").click();

  await expect
    .poll(() => page.evaluate(() => (window as any).__lastGnomeGioInvocation))
    .toEqual({
      invocationToken: "secondary-gio-token",
      paths: ["/notes.txt"],
    });
});

  test("unavailable KDE actions restore focus and prompt both source panes", async ({
    page,
  }) => {
    await openSplitWorkspaceWithKdeServices(page);

    for (const [index, pane] of (["primary", "secondary"] as const).entries()) {
      const row = paneRow(page, pane, "notes.txt");
      await row.dispatchEvent("contextmenu", {
        button: 2,
        clientX: pane === "primary" ? 320 : 640,
        clientY: 260,
      });
      await page
        .locator(
          ".tree-context-menu:visible [role='menuitem'][aria-haspopup='menu']",
        )
        .filter({ hasText: "KDE Services" })
        .click();
      await visibleMenuItem(page, "Create stale marker").click();

      await expect(page.locator(".toast-info").last()).toContainText(
        "This system action is no longer available. Open the menu again.",
      );
      const sourcePane = page.locator(`[data-pane="${pane}"]`);
      await expect(sourcePane).toHaveAttribute("data-pane-active", "true");
      await expect(
        pane === "primary"
          ? page.locator(".file-list-container")
          : sourcePane,
      ).toBeFocused();
      await expect
        .poll(() => page.evaluate(() => (window as any).__kdeInvocations ?? []))
        .toHaveLength(index + 1);
    }

    await expect
      .poll(() => page.evaluate(() => (window as any).__kdeInvocations))
      .toEqual([
        { invocationToken: "stale-kde-token", paths: ["/notes.txt"] },
        { invocationToken: "stale-kde-token", paths: ["/notes.txt"] },
      ]);
  });

test("secondary pane double-click opens a file with its default application", async ({
  page,
}) => {
  await openSplitWorkspace(page);

  await secondaryRow(page, "notes.txt").dblclick();

  await expect
    .poll(() => page.evaluate(() => (window as any).__lastOpenWithInvocation))
    .toEqual({ path: "/notes.txt", applicationId: null });
});

test("Delete in the secondary pane deletes the row selected there", async ({
  page,
}) => {
  await openSplitWorkspace(page);

  await secondaryRow(page, "todo.txt").click();
  await page.keyboard.press("Delete");

  const dialog = page.locator(".file-list-operation-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("todo.txt");
  await dialog.locator(".file-list-op-dialog-confirm").click();

  await expect(
    page.locator('[data-pane="secondary"] tbody [data-file-entry]'),
  ).toHaveCount(2);
  // The primary pane is untouched by the command until it refreshes.
  await expect(
    page
      .locator('[data-pane="secondary"] tbody [data-file-entry]')
      .filter({ hasText: "todo.txt" }),
  ).toHaveCount(0);
});

test("Ctrl+T opens the new tab in the focused pane, not always the primary pane", async ({
  page,
}) => {
  await openSplitWorkspace(page);

  const primaryTabs = page.locator('[data-pane="primary"] .file-list-tab');
  const secondaryTabs = page.locator('[data-pane="secondary"] .file-list-tab');
  const primaryCountBefore = await primaryTabs.count();
  const secondaryCountBefore = await secondaryTabs.count();

  await secondaryRow(page, "notes.txt").click();
  await page.keyboard.press("Control+t");

  await expect(secondaryTabs).toHaveCount(secondaryCountBefore + 1);
  await expect(primaryTabs).toHaveCount(primaryCountBefore);
});
