import { test, expect, Page } from "@playwright/test";

type FsEntry = {
  name: string;
  isDirectory: boolean;
  size: number;
  modified: number;
};

async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    const fs = new Map<string, Array<FsEntry>>();

    const normalize = (path: string) =>
      path.replace(/\\/g, "/").replace(/\/+$/, "") || "/";

    const join = (dir: string, name: string) => {
      const base = normalize(dir);
      return base === "/" ? `/${name}` : `${base}/${name}`;
    };

    const splitNameForConflict = (name: string, isDirectory: boolean) => {
      if (isDirectory) return { base: name, ext: "" };
      const idx = name.lastIndexOf(".");
      if (idx <= 0 || idx === name.length - 1) {
        return { base: name, ext: "" };
      }
      return { base: name.slice(0, idx), ext: name.slice(idx) };
    };

    const resolveUniqueName = (
      dir: string,
      sourceName: string,
      isDirectory: boolean,
    ) => {
      const entries = fs.get(normalize(dir)) ?? [];
      const names = new Set(entries.map((e) => e.name));
      if (!names.has(sourceName)) return sourceName;

      const { base, ext } = splitNameForConflict(sourceName, isDirectory);
      let i = 1;
      while (names.has(`${base} (${i})${ext}`)) i++;
      return `${base} (${i})${ext}`;
    };

    const getParent = (path: string) => {
      const p = normalize(path);
      if (p === "/") return null;
      const idx = p.lastIndexOf("/");
      if (idx <= 0) return "/";
      return p.slice(0, idx);
    };

    const getLeaf = (path: string) => {
      const p = normalize(path);
      const idx = p.lastIndexOf("/");
      return idx >= 0 ? p.slice(idx + 1) : p;
    };

    const removePath = (path: string) => {
      const p = normalize(path);
      const parent = getParent(p);
      if (!parent) throw new Error("Cannot remove root");
      const name = getLeaf(p);

      const parentEntries = fs.get(parent) ?? [];
      const target = parentEntries.find((e) => e.name === name);
      if (!target) throw new Error("not found");

      fs.set(
        parent,
        parentEntries.filter((e) => e.name !== name),
      );

      if (target.isDirectory) {
        for (const key of [...fs.keys()]) {
          if (key === p || key.startsWith(`${p}/`)) {
            fs.delete(key);
          }
        }
      }
    };

    const ensureDir = (path: string) => {
      const p = normalize(path);
      if (!fs.has(p)) fs.set(p, []);
    };

    const deepClone = (entry: FsEntry): FsEntry => ({ ...entry });

    const findEntry = (path: string) => {
      const p = normalize(path);
      const parent = getParent(p);
      if (!parent) return null;
      const leaf = getLeaf(p);
      const entries = fs.get(parent) ?? [];
      return entries.find((e) => e.name === leaf) ?? null;
    };

    const seed = () => {
      fs.clear();
      fs.set("/", [
        { name: "docs", isDirectory: true, size: 0, modified: 1 },
        { name: "notes.txt", isDirectory: false, size: 120, modified: 2 },
        { name: "todo.txt", isDirectory: false, size: 70, modified: 3 },
      ]);
      fs.set("/docs", [
        { name: "notes.txt", isDirectory: false, size: 20, modified: 4 },
      ]);
    };

    seed();

    const mapListEntry = (dir: string, entry: FsEntry) => ({
      name: entry.name,
      path: join(dir, entry.name),
      isDirectory: entry.isDirectory,
      size: entry.size,
      modified: entry.modified,
    });

    const buildDirTree = (path: string) => {
      const p = normalize(path);
      const isRoot = p === "/";
      const children = (fs.get(p) ?? [])
        .filter((e) => e.isDirectory)
        .map((e) => buildDirTree(join(p, e.name)));
      return {
        name: isRoot ? "root" : getLeaf(p),
        path: p,
        isDirectory: true,
        children,
      };
    };

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return buildDirTree(rootPath);
      }

      if (cmd === "list_directory") {
        const dir = normalize(args?.path ?? "/");
        const entries = (fs.get(dir) ?? []).map((e) => mapListEntry(dir, e));
        entries.sort((a, b) => {
          if (a.isDirectory !== b.isDirectory) {
            return Number(b.isDirectory) - Number(a.isDirectory);
          }
          return a.name.localeCompare(b.name);
        });
        return { path: dir, entries };
      }

      if (cmd === "execute_file_operation") {
        const operation = args?.operation;
        const kind = operation?.kind;

        try {
          if (kind === "rename") {
            const sourcePath = normalize(operation.path);
            const parent = getParent(sourcePath);
            if (!parent)
              throw new Error("Cannot rename path without parent directory");
            const sourceName = getLeaf(sourcePath);
            const entries = fs.get(parent) ?? [];
            const target = entries.find((e) => e.name === sourceName);
            if (!target) throw new Error("not found");
            if (entries.some((e) => e.name === operation.newName)) {
              throw new Error("already exists");
            }
            target.name = operation.newName;
            return {
              success: true,
              operation: "rename",
              sourcePath,
              targetPath: join(parent, operation.newName),
              error: null,
            };
          }

          if (kind === "delete") {
            const sourcePath = normalize(operation.path);
            removePath(sourcePath);
            return {
              success: true,
              operation: "delete",
              sourcePath,
              targetPath: null,
              error: null,
            };
          }

          if (kind === "newFile" || kind === "newFolder") {
            const dir = normalize(operation.directory);
            ensureDir(dir);
            const entries = fs.get(dir) ?? [];
            if (entries.some((e) => e.name === operation.name)) {
              throw new Error("already exists");
            }
            const created: FsEntry = {
              name: operation.name,
              isDirectory: kind === "newFolder",
              size: kind === "newFolder" ? 0 : 1,
              modified: Date.now(),
            };
            entries.push(created);
            fs.set(dir, entries);
            if (created.isDirectory) {
              ensureDir(join(dir, created.name));
            }
            return {
              success: true,
              operation: kind,
              sourcePath: dir,
              targetPath: join(dir, operation.name),
              error: null,
            };
          }

          if (kind === "copy" || kind === "cut") {
            const sourcePath = normalize(operation.sourcePath);
            const targetDirectory = normalize(operation.targetDirectory);
            const sourceEntry = findEntry(sourcePath);
            if (!sourceEntry) throw new Error("not found");
            ensureDir(targetDirectory);

            const uniqueName = resolveUniqueName(
              targetDirectory,
              sourceEntry.name,
              sourceEntry.isDirectory,
            );

            const targetEntry = deepClone(sourceEntry);
            targetEntry.name = uniqueName;
            const targetEntries = fs.get(targetDirectory) ?? [];
            targetEntries.push(targetEntry);
            fs.set(targetDirectory, targetEntries);

            const sourceDirPath = sourceEntry.isDirectory ? sourcePath : null;
            const targetPath = join(targetDirectory, uniqueName);
            if (sourceEntry.isDirectory) {
              ensureDir(targetPath);
              if (sourceDirPath) {
                for (const [key, value] of fs.entries()) {
                  if (key.startsWith(`${sourcePath}/`)) {
                    const suffix = key.slice(sourcePath.length);
                    fs.set(`${targetPath}${suffix}`, value.map(deepClone));
                  }
                }
              }
            }

            if (kind === "cut") {
              removePath(sourcePath);
            }

            return {
              success: true,
              operation: kind,
              sourcePath,
              targetPath,
              error: null,
            };
          }

          return {
            success: false,
            operation: kind ?? "unknown",
            sourcePath: null,
            targetPath: null,
            error: "Unsupported file operation",
          };
        } catch (error) {
          return {
            success: false,
            operation: kind ?? "unknown",
            sourcePath:
              operation?.path ??
              operation?.sourcePath ??
              operation?.directory ??
              null,
            targetPath: operation?.targetDirectory ?? null,
            error: String(error),
          };
        }
      }

      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

function getRowByName(page: Page, name: string) {
  return page
    .locator("tbody tr")
    .filter({ has: page.locator("td", { hasText: name }) })
    .first();
}

function visibleMenuItem(page: Page, label: string) {
  return page
    .locator(".tree-context-menu:visible [role='menuitem']")
    .filter({ hasText: label })
    .first();
}

async function openRowContextMenu(row: ReturnType<typeof getRowByName>) {
  await row.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 280,
    clientY: 220,
  });
}

async function clickMenuAndAcceptDialog(
  page: Page,
  menuLabel: string,
  operationName?: string,
) {
  await visibleMenuItem(page, menuLabel).click({ force: true });

  const dialog = page.locator(".file-list-operation-dialog");
  await expect(dialog).toBeVisible();

  if (typeof operationName === "string") {
    await dialog
      .locator(".file-list-operation-dialog-input")
      .fill(operationName);
  }

  await dialog.locator(".file-list-op-dialog-confirm").click();
}

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(page.locator("tbody tr")).toHaveCount(3);
});

test("rename flow via context + keyboard", async ({ page }) => {
  const notesRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesRow);

  await clickMenuAndAcceptDialog(page, "Rename", "renamed.txt");

  await expect(page.getByRole("status")).toContainText(
    "Renamed to renamed.txt",
  );
  await expect(getRowByName(page, "renamed.txt")).toBeVisible();

  const todoRow = getRowByName(page, "todo.txt");
  await todoRow.click();
  await page.keyboard.press("F2");
  await page.locator(".file-list-operation-dialog-input").fill("todo-2.txt");
  await page.locator(".file-list-op-dialog-confirm").click();

  await expect(page.getByRole("status")).toContainText("Renamed to todo-2.txt");
  await expect(getRowByName(page, "todo-2.txt")).toBeVisible();
});

test("delete flow with confirm and feedback", async ({ page }) => {
  const row = getRowByName(page, "todo.txt");
  await openRowContextMenu(row);

  await clickMenuAndAcceptDialog(page, "Delete");

  await expect(page.getByRole("status")).toContainText("Deleted todo.txt");
  await expect(getRowByName(page, "todo.txt")).toHaveCount(0);

  const notesRow = getRowByName(page, "notes.txt");
  await notesRow.click();
  await page.keyboard.press("Delete");
  await page.locator(".file-list-op-dialog-confirm").click();

  await expect(page.getByRole("status")).toContainText("Deleted notes.txt");
  await expect(getRowByName(page, "notes.txt")).toHaveCount(0);
});

test("create file and folder flow", async ({ page }) => {
  const tableWrap = page.locator(".file-list-table-wrap");

  await tableWrap.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 260,
    clientY: 260,
  });
  await clickMenuAndAcceptDialog(page, "New File", "new-file.txt");

  await expect(page.getByRole("status")).toContainText(
    "Created file new-file.txt",
  );
  await expect(getRowByName(page, "new-file.txt")).toBeVisible();

  await tableWrap.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 260,
    clientY: 260,
  });
  await clickMenuAndAcceptDialog(page, "New Folder", "New Folder A");

  await expect(page.getByRole("status")).toContainText(
    "Created folder New Folder A",
  );
  await expect(getRowByName(page, "New Folder A")).toBeVisible();
});

test("copy/cut/paste conflict rename flow", async ({ page }) => {
  const notesRootRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesRootRow);
  await visibleMenuItem(page, "Copy").click({ force: true });
  await expect(page.getByRole("status")).toContainText("Copied notes.txt");

  const docsRow = getRowByName(page, "docs");
  await openRowContextMenu(docsRow);
  await visibleMenuItem(page, "Paste Into Folder").click({ force: true });

  await docsRow.dblclick();
  await expect(getRowByName(page, "notes.txt")).toBeVisible();
  await expect(getRowByName(page, "notes (1).txt")).toBeVisible();

  await page
    .getByRole("button", { name: "Navigate to /", exact: true })
    .click();
  await expect(getRowByName(page, "notes.txt")).toBeVisible();

  const notesAgainRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesAgainRow);
  await visibleMenuItem(page, "Cut").click({ force: true });
  await expect(page.getByRole("status")).toContainText("Cut notes.txt");

  const docsAgainRow = getRowByName(page, "docs");
  await openRowContextMenu(docsAgainRow);
  await visibleMenuItem(page, "Paste Into Folder").click({ force: true });

  await docsAgainRow.dblclick();
  await expect(getRowByName(page, "notes (2).txt")).toBeVisible();
});

test("multi-select: shift range-select, ctrl toggle, and bulk delete", async ({
  page,
}) => {
  const footer = page.locator(".file-list-footer");
  const docsRow = getRowByName(page, "docs");
  const notesRow = getRowByName(page, "notes.txt");
  const todoRow = getRowByName(page, "todo.txt");

  // Plain click selects a single row.
  await docsRow.click();
  await expect(docsRow).toHaveClass(/selected/);
  await expect(footer).toContainText("1 selected");

  // Shift+click range-selects from the anchor (docs) through todo.txt,
  // which spans all 3 rows (docs, notes.txt, todo.txt in sorted order).
  await todoRow.click({ modifiers: ["Shift"] });
  await expect(docsRow).toHaveClass(/selected/);
  await expect(notesRow).toHaveClass(/selected/);
  await expect(todoRow).toHaveClass(/selected/);
  await expect(footer).toContainText("3 selected");

  // Ctrl/Cmd+click toggles a single row out of the multi-selection without
  // affecting the others.
  await notesRow.click({ modifiers: ["Control"] });
  await expect(notesRow).not.toHaveClass(/selected/);
  await expect(docsRow).toHaveClass(/selected/);
  await expect(todoRow).toHaveClass(/selected/);
  await expect(footer).toContainText("2 selected");

  // Plain click collapses back to a single-row selection.
  await notesRow.click();
  await expect(notesRow).toHaveClass(/selected/);
  await expect(docsRow).not.toHaveClass(/selected/);
  await expect(todoRow).not.toHaveClass(/selected/);
  await expect(footer).toContainText("1 selected");

  // Ctrl/Cmd+A selects every visible row, then Delete opens a bulk-confirm
  // dialog reusing the same delete command handler per selected item.
  await page.locator(".file-list-container").click();
  await page.keyboard.press("ControlOrMeta+a");
  await expect(footer).toContainText("3 selected");

  await page.keyboard.press("Delete");
  const dialog = page.locator(".file-list-operation-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Delete 3 selected items?");
  await dialog.locator(".file-list-op-dialog-confirm").click();

  await expect(page.locator("tbody tr")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Deleted 3 items");
});
