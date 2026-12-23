import { test, expect, type Locator, type Page } from "@playwright/test";

type FsEntry = {
  name: string;
  isDirectory: boolean;
  size: number;
  modified: number;
};

type MockDirTree = {
  name: string;
  path: string;
  isDirectory: true;
  children: MockDirTree[];
};

async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    const fs = new Map<string, Array<FsEntry>>();
    const eventHandlers = new Map<string, { eventId: number; handlerId: number }>();
    const watchedPaths = new Set<string>();
    const pendingArchives = new Map<string, (cancelled: boolean) => void>();
    const archiveInvocations: any[] = [];
    let callbackId = 1;
    let eventId = 1;
    const trashed = new Map<
      string,
      { parent: string; entry: FsEntry; children: Array<[string, FsEntry[]]> }
    >();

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

    const buildDirTree = (path: string): MockDirTree => {
      const p = normalize(path);
      const isRoot = p === "/";
      const children: MockDirTree[] = (fs.get(p) ?? [])
        .filter((e) => e.isDirectory)
        .map((e) => buildDirTree(join(p, e.name)));
      return {
        name: isRoot ? "root" : getLeaf(p),
        path: p,
        isDirectory: true,
        children,
      };
    };

    const emitDirectoryChanged = (path: string) => {
      if (!watchedPaths.has(path)) return;
      const registration = eventHandlers.get("directory-changed");
      if (!registration) return;
      const callback = (window as any)[`_${registration.handlerId}`];
      callback?.({
        event: "directory-changed",
        id: registration.eventId,
        payload: { paths: [path] },
      });
    };

    const identities = new WeakMap<FsEntry, string>();
    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "selection_identities") {
        return args.paths.map((path: string) => {
          const entry = findEntry(path);
          if (!entry) return null;
          if (!identities.has(entry)) identities.set(entry, crypto.randomUUID());
          return identities.get(entry);
        });
      }
      if (cmd === "plugin:event|listen") {
        const id = eventId++;
        eventHandlers.set(args.event, { eventId: id, handlerId: args.handler });
        return id;
      }

      if (cmd === "plugin:event|unlisten") {
        const registration = eventHandlers.get(args.event);
        if (registration?.eventId === args.eventId) {
          eventHandlers.delete(args.event);
        }
        return null;
      }

      if (cmd === "plugin:dialog|open") {
        return "/chosen";
      }

      if (cmd === "inspect_archive_conflicts") {
        const names = args?.archivePath === "/collision.zip"
          ? (window as any).__archiveConflicts ?? ["notes.txt"] : [];
        return {
          inspectionId: "reviewed-zip",
          conflictNames: names,
          conflicts: names.map((relativePath: string) => ({
            relativePath, sourcePath: `${args.archivePath}/${relativePath}`, targetPath: `/${relativePath}`,
            sourceSize: 240, sourceModified: null, sourceIsDir: false,
            targetSize: 120, targetModified: 2, targetIsDir: false, sameFile: false,
          })),
        };
      }

      if (cmd === "execute_archive_operation") {
        const operation = args?.operation;
        archiveInvocations.push(operation);
        const requestId = args?.requestId;
        const registration = eventHandlers.get("archive-operation-progress");
        const emitProgress = (completedEntries: number) => {
          if (!registration) return;
          const callback = (window as any)[`_${registration.handlerId}`];
          callback?.({
            event: "archive-operation-progress",
            id: registration.eventId,
            payload: {
              requestId,
              operation: operation.kind,
              completedEntries,
              totalEntries: 1,
              processedBytes: completedEntries === 0 ? 0 : 240,
            },
          });
        };
        emitProgress(0);

        if (operation.archivePath === "/slow.zip") {
          return new Promise((resolve) => {
            pendingArchives.set(requestId, (cancelled) => {
              pendingArchives.delete(requestId);
              resolve({
                operation: operation.kind,
                targetPath: "",
                entryCount: 0,
                cancelled,
              });
            });
          });
        }

        if (operation.kind === "extractToFolder") {
          const entries = fs.get("/") ?? [];
          entries.push({ name: "sample", isDirectory: true, size: 0, modified: 6 });
          fs.set("/", entries);
          fs.set("/sample", []);
        } else if (
          operation.kind === "extractHere" &&
          operation.archivePath === "/collision.zip" &&
          operation.decisions?.[0]?.policy === "keepBoth"
        ) {
          const entries = fs.get("/") ?? [];
          entries.push({
            name: "notes (1).txt",
            isDirectory: false,
            size: 240,
            modified: 7,
          });
          fs.set("/", entries);
        }
        emitProgress(1);
        return {
          operation: operation.kind,
          targetPath: operation.kind === "extractToFolder" ? "/sample" : "/",
          entryCount: 1,
          cancelled: false,
        };
      }

      if (cmd === "cancel_archive_operation") {
        pendingArchives.get(args?.requestId)?.(true);
        return null;
      }

      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return buildDirTree(rootPath);
      }

      if (cmd === "sync_directory_watches") {
        watchedPaths.clear();
        for (const path of args?.paths ?? []) watchedPaths.add(path);
        return { unavailablePaths: [] };
      }

      if (cmd === "list_directory") {
        const dir = normalize(args?.path ?? "/");
        if ((window as any).__delayNextDirectoryListing) {
          (window as any).__delayNextDirectoryListing = false;
          await new Promise<void>((resolve) => {
            (window as any).__resolveDirectoryListing = resolve;
          });
        }
        const entries = (fs.get(dir) ?? []).map((e) => mapListEntry(dir, e));
        entries.sort((a, b) => {
          if (a.isDirectory !== b.isDirectory) {
            return Number(b.isDirectory) - Number(a.isDirectory);
          }
          return a.name.localeCompare(b.name);
        });
        return { path: dir, entries };
      }

      if (cmd === "inspect_file_transfers") {
        return args.sourcePaths.map((sourcePath: string) => {
          const incoming = findEntry(sourcePath);
          const targetPath = join(args.targetDirectory, getLeaf(sourcePath));
          const existing = findEntry(targetPath);
          return {
            expected: { source: sourcePath, directory: args.targetDirectory, target: existing ? targetPath : null },
            conflict: existing ? {
              sourcePath, targetPath, sameFile: sourcePath === targetPath, overwriteBlocked: false,
              sourceSize: incoming?.size, sourceModified: incoming?.modified, sourceIsDir: incoming?.isDirectory,
              targetSize: existing.size, targetModified: existing.modified, targetIsDir: existing.isDirectory,
            } : null,
          };
        });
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
            const parent = getParent(sourcePath);
            const name = getLeaf(sourcePath);
            const entries = fs.get(parent ?? "/") ?? [];
            const target = entries.find((e) => e.name === name);
            if (target) {
              const children: Array<[string, FsEntry[]]> = [];
              if (target.isDirectory) {
                for (const [key, value] of fs.entries()) {
                  if (key === sourcePath || key.startsWith(`${sourcePath}/`)) {
                    children.push([key, value.map(deepClone)]);
                  }
                }
              }
              trashed.set(sourcePath, {
                parent: parent ?? "/",
                entry: deepClone(target),
                children,
              });
            }
            removePath(sourcePath);
            return {
              success: true,
              operation: "delete",
              sourcePath,
              targetPath: null,
              error: null,
              skipped: false,
            };
          }

          if (kind === "permanentDelete") {
            const sourcePath = normalize(operation.path);
            removePath(sourcePath);
            return {
              success: true,
              operation: "permanentDelete",
              sourcePath,
              targetPath: null,
              error: null,
              skipped: false,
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

      if (cmd === "restore_from_trash") {
        const originalPath = normalize(args?.originalPath ?? "");
        const record = trashed.get(originalPath);
        if (!record) throw new Error("not found in trash");
        const parentEntries = fs.get(record.parent) ?? [];
        parentEntries.push({ ...record.entry });
        fs.set(record.parent, parentEntries);
        for (const [key, value] of record.children) {
          fs.set(key, value.map((v) => ({ ...v })));
        }
        trashed.delete(originalPath);
        return null;
      }

      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = {
      invoke,
      transformCallback(callback: (...args: any[]) => void) {
        const id = callbackId++;
        (window as any)[`_${id}`] = callback;
        return id;
      },
    };
    (window as any).__TAURI_EVENT_PLUGIN_INTERNALS__ = {
      unregisterListener(event: string) {
        eventHandlers.delete(event);
      },
    };
    (window as any).__seedArchiveEntries = () => {
      const entries = fs.get("/") ?? [];
      entries.push(
        { name: "sample.zip", isDirectory: false, size: 240, modified: 4 },
        { name: "slow.zip", isDirectory: false, size: 1024, modified: 5 },
        { name: "collision.zip", isDirectory: false, size: 240, modified: 6 },
      );
      fs.set("/", entries);
      fs.set("/chosen", []);
    };
    (window as any).__archiveInvocations = archiveInvocations;
    (window as any).__externalCreate = (directory: string, entry: FsEntry) => {
      const path = normalize(directory);
      fs.set(path, [...(fs.get(path) ?? []), entry]);
      if (entry.isDirectory) ensureDir(join(path, entry.name));
      emitDirectoryChanged(directory);
    };
    (window as any).__externalRename = (path: string, name: string) => {
      const normalizedPath = normalize(path);
      const parent = getParent(normalizedPath);
      if (!parent) throw new Error("Cannot rename root");
      const entry = findEntry(normalizedPath);
      if (!entry) throw new Error("not found");
      entry.name = name;
      emitDirectoryChanged(parent);
    };
    (window as any).__externalDelete = (path: string) => {
      const parent = getParent(path);
      removePath(path);
      if (parent) emitDirectoryChanged(parent);
    };
  });
}

async function seedArchiveEntries(page: Page) {
  await page.evaluate(() => (window as any).__seedArchiveEntries());
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page
    .locator('.dropdown-menu[aria-label="File menu"]')
    .getByRole("menuitem", { name: /^Refresh/ })
    .click();
  await expect(getRowByName(page, "sample.zip")).toBeVisible();
}

function getRowByName(page: Page, name: string) {
  return page
    .locator("tbody [data-file-entry]")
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

function operationStatus(page: Page) {
  return page.locator("[data-operation-feedback]");
}

async function switchListerMode(page: Page, mode: string) {
  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await palette.locator(".command-palette-input").fill(`>file lister ${mode}`);
  await palette
    .getByRole("option", { name: `File Lister: ${mode} View` })
    .click();
}

async function dragEntryTo(
  page: Page,
  source: ReturnType<typeof getRowByName>,
  target: Locator,
  modifiers: { ctrl?: boolean; beforeDrop?: () => Promise<void> } = {},
) {
  const sourceBox = await source.boundingBox();
  const targetBox = await target.boundingBox();
  if (!sourceBox || !targetBox)
    throw new Error("Drag source or target is not visible");

  if (modifiers.ctrl) await page.keyboard.down("Control");
  await page.mouse.move(
    sourceBox.x + Math.min(24, sourceBox.width / 2),
    sourceBox.y + sourceBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(sourceBox.x + 40, sourceBox.y + sourceBox.height / 2, {
    steps: 3,
  });
  await page.mouse.move(
    targetBox.x + targetBox.width / 2,
    targetBox.y + targetBox.height / 2,
    { steps: 6 },
  );
  await modifiers.beforeDrop?.();
  await page.mouse.up();
  if (modifiers.ctrl) await page.keyboard.up("Control");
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

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.title.startsWith("rename preserves expanded tab presentation")) {
    await page.setViewportSize({ width: 1800, height: 1000 });
    await page.addInitScript(() => {
      localStorage.setItem(
        "tycho:settings",
        JSON.stringify({
          version: 13,
          listerControlVisibility: "expanded",
        }),
      );
      localStorage.setItem(
        "tycho:workspace-state",
        JSON.stringify({
          version: 6,
          tabs: [
            {
              id: "primary-root",
              path: "/",
              presentation: {
                itemSeparation: "sections",
                filterText: "todo",
                columns: ["name", "type", "modified", "size", "created"],
              },
            },
          ],
          activeTabId: "primary-root",
          selectedPath: "/",
          split: null,
        }),
      );
    });
  }
  await installMockTauri(page);
  await page.goto("/");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(
    testInfo.title.startsWith("rename preserves expanded tab presentation")
      ? 1
      : 3,
  );
});

test("reflects external create, rename, and delete changes without manual refresh", async ({
  page,
}) => {
  await page.evaluate(() =>
    (window as any).__externalCreate("/", {
      name: "terminal.txt",
      isDirectory: false,
      size: 32,
      modified: 10,
    }),
  );
  await expect(getRowByName(page, "terminal.txt")).toBeVisible();

  await page.evaluate(() =>
    (window as any).__externalRename("/terminal.txt", "renamed.txt"),
  );
  await expect(getRowByName(page, "terminal.txt")).toHaveCount(0);
  await expect(getRowByName(page, "renamed.txt")).toBeVisible();

  await page.evaluate(() => (window as any).__externalDelete("/renamed.txt"));
  await expect(getRowByName(page, "renamed.txt")).toHaveCount(0);
});

test("keeps rows mounted during background create and delete refreshes", async ({
  page,
}) => {
  const primaryPane = page.locator(".file-list-container");
  const selectedRow = getRowByName(page, "todo.txt");
  await selectedRow.click();
  await expect(selectedRow).toHaveAttribute("aria-selected", "true");

  await page.evaluate(() => {
    (window as any).__delayNextDirectoryListing = true;
    (window as any).__externalCreate("/", {
      name: "terminal.txt",
      isDirectory: false,
      size: 32,
      modified: 10,
    });
  });

  await expect(primaryPane).not.toHaveClass(/is-loading/);
  await expect(selectedRow).toBeVisible();
  await expect(selectedRow).toHaveAttribute("aria-selected", "true");
  await expect(getRowByName(page, "terminal.txt")).toHaveCount(0);

  await page.evaluate(() => {
    (window as any).__resolveDirectoryListing();
  });
  await expect(getRowByName(page, "terminal.txt")).toBeVisible();
  await expect(selectedRow).toHaveAttribute("aria-selected", "true");

  await page.evaluate(() => {
    (window as any).__delayNextDirectoryListing = true;
    (window as any).__externalDelete("/terminal.txt");
  });

  await expect(primaryPane).not.toHaveClass(/is-loading/);
  await expect(getRowByName(page, "terminal.txt")).toBeVisible();
  await expect(selectedRow).toHaveAttribute("aria-selected", "true");

  await page.evaluate(() => {
    (window as any).__resolveDirectoryListing();
  });
  await expect(getRowByName(page, "terminal.txt")).toHaveCount(0);
  await expect(selectedRow).toHaveAttribute("aria-selected", "true");
});

test("drags a file into a folder within the primary pane", async ({ page }) => {
  await dragEntryTo(
    page,
    getRowByName(page, "todo.txt"),
    getRowByName(page, "docs"),
    {
      beforeDrop: async () => {
        await expect(page.locator(".file-pane-drop-feedback")).toHaveCount(0);
        await expect(page.locator(".is-file-pane-drop-target")).toHaveCount(0);
      },
    },
  );

  expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");
  await expect(getRowByName(page, "todo.txt")).toHaveCount(0);
  await getRowByName(page, "docs").dblclick();
  await expect(getRowByName(page, "todo.txt")).toBeVisible();
});

test("shows a busy cursor while navigating into a directory", async ({ page }) => {
  await page.evaluate(() => {
    (window as any).__delayNextDirectoryListing = true;
  });

  await getRowByName(page, "docs").dblclick();

  const primaryPane = page.locator(".file-list-container");
  await expect(primaryPane).toHaveClass(/is-loading/);

  await page.evaluate(() => {
    (window as any).__resolveDirectoryListing();
  });

  await expect(getRowByName(page, "notes.txt")).toBeVisible();
  await expect(primaryPane).not.toHaveClass(/is-loading/);
});

test("middle-click opens directories in a new tab in either pane", async ({
  page,
}) => {
  await page.getByTitle("Split vertically").click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');

  await secondary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "docs" })
    .click({ button: "middle" });
  await expect(secondary.locator(".file-list-tab")).toHaveCount(2);
  await expect(secondary).toHaveAttribute("data-file-pane-root", "/docs");

  await primary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "docs" })
    .click({ button: "middle" });
  await expect(primary.locator(".file-list-tab")).toHaveCount(2);
  await expect(primary).toHaveAttribute("data-file-pane-root", "/docs");
});

test("drags a file from primary into the split pane directory", async ({ page }) => {
  await page.getByTitle("Split vertically").click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(secondary).toBeVisible();
  await expect(primary).toHaveAttribute("data-pane-active", "true");
  await secondary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "docs" })
    .dblclick();
  await expect(secondary).toHaveAttribute("data-file-pane-root", "/docs");
  await expect(secondary).toHaveAttribute("data-pane-active", "true");

  const primaryTodo = primary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "todo.txt" });
  await dragEntryTo(page, primaryTodo, secondary.locator(".file-list-footer"), {
    beforeDrop: async () => {
      await expect(secondary).toHaveAttribute("data-drop-active", "true");
      await expect(secondary.locator(".file-pane-drop-feedback")).toContainText(
        "Move here",
      );
      await expect(primary).toHaveAttribute("data-pane-active", "true");
    },
  });

  await expect(primaryTodo).toHaveCount(0);
  await expect(secondary).toHaveAttribute("data-pane-active", "true");
  const secondaryTodo = secondary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "todo.txt" });
  await expect(secondaryTodo).toBeVisible();

  await dragEntryTo(
    page,
    secondaryTodo,
    page.locator('[data-pane="primary"] .file-list-footer'),
  );
  await expect(secondaryTodo).toHaveCount(0);
  await expect(
    page
      .locator('[data-pane="primary"] tbody [data-file-entry]')
      .filter({ hasText: "todo.txt" }),
  ).toBeVisible();
});

test("can disable split-pane feedback without disabling file drops", async ({
  page,
}) => {
  await page.evaluate(() => {
    const settingsKey = "tycho:settings";
    const settings = JSON.parse(localStorage.getItem(settingsKey) ?? "{}");
    const feedbackSettings = {
      ...settings,
      paneFeedbackEnabled: false,
      paneFeedbackColor: "#ff00aa",
    };
    localStorage.setItem(settingsKey, JSON.stringify(feedbackSettings));

    const profilesKey = "tycho:workspace-profiles";
    const profilesState = JSON.parse(
      localStorage.getItem(profilesKey) ?? '{"profiles":{}}',
    );
    for (const profile of Object.values(profilesState.profiles ?? {}) as Array<{
      settingsSnapshot?: object;
    }>) {
      profile.settingsSnapshot = feedbackSettings;
    }
    localStorage.setItem(profilesKey, JSON.stringify(profilesState));
  });
  await page.reload();
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(3);

  await page.getByTitle("Split vertically").click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await secondary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "docs" })
    .dblclick();

  expect(
    await page
      .locator(".file-list-container")
      .evaluate((element) =>
        getComputedStyle(element)
          .getPropertyValue("--file-pane-feedback-color")
          .trim(),
      ),
  ).toBe("#ff00aa");
  await expect(primary).not.toHaveClass(/is-focused-pane/);
  await expect(secondary).not.toHaveClass(/is-focused-pane/);

  const primaryTodo = primary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "todo.txt" });
  await dragEntryTo(page, primaryTodo, secondary.locator(".file-list-footer"), {
    beforeDrop: async () => {
      await expect(secondary).toHaveAttribute("data-drop-active", "true");
      await expect(secondary).not.toHaveClass(/is-file-pane-drop-target/);
      await expect(secondary.locator(".file-pane-drop-feedback")).toHaveCount(
        0,
      );
    },
  });

  await expect(primaryTodo).toHaveCount(0);
  await expect(
    secondary.locator("tbody [data-file-entry]").filter({ hasText: "todo.txt" }),
  ).toBeVisible();
});

test("routes clipboard shortcuts through the focused split pane", async ({
  page,
}) => {
  await page.getByTitle("Split vertically").click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');

  await secondary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "docs" })
    .dblclick();
  await expect(secondary).toHaveAttribute("data-file-pane-root", "/docs");

  // Cut from primary and paste after clicking the secondary pane. The item
  // must move into /docs rather than being pasted back into the source pane.
  const primaryTodo = primary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "todo.txt" });
  await primaryTodo.click();
  await page.keyboard.press("Control+x");
  await secondary.locator(".file-list-footer").click();
  await page.keyboard.press("Control+v");

  await expect(primaryTodo).toHaveCount(0);
  await expect(
    secondary.locator("tbody [data-file-entry]").filter({ hasText: "todo.txt" }),
  ).toBeVisible();

  // Copy in the opposite direction to prove the secondary selection is the
  // clipboard source. Keep Both resolves the intentional notes.txt conflict.
  const secondaryNotes = secondary
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "notes.txt" });
  await secondaryNotes.click();
  await page.keyboard.press("Control+c");
  await primary.locator(".file-list-footer").click();
  await page.keyboard.press("Control+v");

  const conflictDialog = page.locator(".file-list-operation-dialog", {
    hasText: "Name conflict",
  });
  await expect(conflictDialog).toBeVisible();
  await conflictDialog.locator("button", { hasText: "Keep Both" }).click();

  await expect(secondaryNotes).toBeVisible();
  await expect(
    primary.locator(".file-list-name", { hasText: "notes (1).txt" }),
  ).toBeVisible();
});

test("rename flow via context + keyboard", async ({ page }) => {
  const notesRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesRow);

  await clickMenuAndAcceptDialog(page, "Rename", "renamed.txt");

  await expect(operationStatus(page)).toContainText("Renamed to renamed.txt");
  await expect(operationStatus(page)).toBeHidden();
  await expect(getRowByName(page, "renamed.txt")).toBeVisible();

  const todoRow = getRowByName(page, "todo.txt");
  await todoRow.click();
  await page.keyboard.press("F2");
  await page.locator(".file-list-operation-dialog-input").fill("todo-2.txt");
  await page.locator(".file-list-op-dialog-confirm").click();

  await expect(operationStatus(page)).toContainText("Renamed to todo-2.txt");
  await expect(getRowByName(page, "todo-2.txt")).toBeVisible();
});

test("Restore selection follows a verified rename but not a reopened tab", async ({ page }) => {
  await getRowByName(page, "todo.txt").click();
  await page.keyboard.press("Control+t");
  await expect(page.locator(".file-list-tab")).toHaveCount(2);
  await getRowByName(page, "todo.txt").click();
  await page.keyboard.press("F2");
  await page.locator(".file-list-operation-dialog-input").fill("done.txt");
  await page.locator(".file-list-op-dialog-confirm").click();
  const renamed = getRowByName(page, "done.txt");
  await expect(renamed).toBeVisible();
  await getRowByName(page, "notes.txt").click();
  await page.keyboard.press("Control+Shift+p");
  await page.locator(".command-palette-input").fill(">Restore selection");
  await page.keyboard.press("Enter");
  await expect(renamed).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Control+w");
  await expect(page.locator(".file-list-tab")).toHaveCount(1);
  await page.keyboard.press("Control+Shift+t");
  await expect(page.locator(".file-list-tab")).toHaveCount(2);
  await page.getByRole("button", { name: "Selection", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Restore selection" })).toHaveAttribute("aria-disabled", "true");
});

for (const mode of ["List", "Tree", "Icon", "Grid"]) {
  test(`rename preserves expanded tab presentation in ${mode} view`, async ({
    page,
  }) => {
    await switchListerMode(page, mode);
    const todoEntry = page.locator('[data-file-path="/todo.txt"]');
    await todoEntry.click();
    await page.keyboard.press("F2");
    await page
      .locator(".file-list-operation-dialog-input")
      .fill("todo-renamed.txt");
    await page.locator(".file-list-op-dialog-confirm").click();

    await expect(
      page.locator('[data-file-path="/todo-renamed.txt"]'),
    ).toBeVisible();
    await expect(page.locator('[data-file-path="/notes.txt"]')).toHaveCount(0);

    await switchListerMode(page, "List");
    await expect(
      page.locator(".file-list-table thead").getByText("Created", {
        exact: true,
      }),
    ).toBeVisible();
  });
}

test("delete flow with confirm and feedback", async ({ page }) => {
  const row = getRowByName(page, "todo.txt");
  await openRowContextMenu(row);

  await clickMenuAndAcceptDialog(page, "Delete");

  await expect(operationStatus(page)).toContainText("Deleted todo.txt");
  await expect(getRowByName(page, "todo.txt")).toHaveCount(0);

  const notesRow = getRowByName(page, "notes.txt");
  await notesRow.click();
  await page.keyboard.press("Delete");
  await page.locator(".file-list-op-dialog-confirm").click();

  await expect(operationStatus(page)).toContainText("Deleted notes.txt");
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

  await expect(operationStatus(page)).toContainText(
    "Created file new-file.txt",
  );
  await expect(getRowByName(page, "new-file.txt")).toBeVisible();

  await tableWrap.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 260,
    clientY: 260,
  });
  await clickMenuAndAcceptDialog(page, "New Folder", "New Folder A");

  await expect(operationStatus(page)).toContainText(
    "Created folder New Folder A",
  );
  await expect(getRowByName(page, "New Folder A")).toBeVisible();
});

test("keeps the pane mounted during in-app create and delete reconciliation", async ({
  page,
}) => {
  const primaryPane = page.locator(".file-list-container");
  const tableWrap = page.locator(".file-list-table-wrap");

  await tableWrap.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 260,
    clientY: 260,
  });
  await visibleMenuItem(page, "New File").click({ force: true });
  const createDialog = page.locator(".file-list-operation-dialog");
  await createDialog
    .locator(".file-list-operation-dialog-input")
    .fill("stable.txt");
  await page.evaluate(() => {
    (window as any).__delayNextDirectoryListing = true;
  });
  await createDialog.locator(".file-list-op-dialog-confirm").click();

  await expect(primaryPane).not.toHaveClass(/is-loading/);
  await expect(getRowByName(page, "stable.txt")).toBeVisible();
  await expect(getRowByName(page, "notes.txt")).toBeVisible();
  await page.evaluate(() => {
    (window as any).__resolveDirectoryListing();
  });
  await expect(operationStatus(page)).toContainText("Created file stable.txt");

  await openRowContextMenu(getRowByName(page, "stable.txt"));
  await visibleMenuItem(page, "Delete").click({ force: true });
  const deleteDialog = page.locator(".file-list-operation-dialog");
  await page.evaluate(() => {
    (window as any).__delayNextDirectoryListing = true;
  });
  await deleteDialog.locator(".file-list-op-dialog-confirm").click();

  await expect(primaryPane).not.toHaveClass(/is-loading/);
  await expect(getRowByName(page, "notes.txt")).toBeVisible();
  await page.evaluate(() => {
    (window as any).__resolveDirectoryListing();
  });
  await expect(operationStatus(page)).toContainText("Deleted stable.txt");
  await expect(getRowByName(page, "stable.txt")).toHaveCount(0);
});

test("ZIP context actions report progress and refresh extracted output", async ({
  page,
}) => {
  await seedArchiveEntries(page);
  const archiveRow = getRowByName(page, "sample.zip");
  await openRowContextMenu(archiveRow);

  await expect(visibleMenuItem(page, "Extract Here")).toBeVisible();
  await expect(visibleMenuItem(page, "Extract to...")).toBeVisible();
  await expect(visibleMenuItem(page, "Extract to sample/")).toBeVisible();
  await expect(visibleMenuItem(page, "Compress to ZIP")).toBeVisible();
  await visibleMenuItem(page, "Extract to sample/").click();

  await expect(page.locator(".toast-success")).toContainText(
    "Extracted sample.zip",
  );
  await expect(getRowByName(page, "sample")).toBeVisible();
  await expect(page.locator(".tree-context-menu")).toHaveCount(0);
});

test("Extract to picker dispatches the selected destination", async ({ page }) => {
  await seedArchiveEntries(page);
  await openRowContextMenu(getRowByName(page, "sample.zip"));
  await visibleMenuItem(page, "Extract to...").click();

  await expect(page.locator(".toast-success")).toContainText(
    "Extracted sample.zip",
  );
  await expect
    .poll(() =>
      page.evaluate(() => (window as any).__archiveInvocations.at(-1)),
    )
    .toMatchObject({
      kind: "extractToDirectory",
      archivePath: "/sample.zip",
      destinationDirectory: "/chosen",
      conflictPolicy: "keepBoth",
    });
});

test("ZIP progress toast cancels the active archive request", async ({ page }) => {
  await seedArchiveEntries(page);
  const archiveRow = getRowByName(page, "slow.zip");
  await openRowContextMenu(archiveRow);
  await visibleMenuItem(page, "Extract Here").click();

  const progressToast = page.locator(".toast-info", {
    hasText: "Extracting slow.zip",
  });
  await expect(progressToast).toBeVisible();
  await progressToast.getByRole("button", { name: "Cancel" }).click();

  await expect(page.locator(".toast-info")).toContainText(
    "Extracting slow.zip cancelled.",
  );
});

test("Extract Here resolves collisions before writing archive output", async ({
  page,
}) => {
  await seedArchiveEntries(page);
  await openRowContextMenu(getRowByName(page, "collision.zip"));
  await visibleMenuItem(page, "Extract Here").click();

  const dialog = page.getByRole("dialog", { name: "Resolve name conflicts" });
  await expect(dialog).toContainText('"notes.txt" already exists');
  await dialog.locator("..").click({ position: { x: 4, y: 4 } });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Skip" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Keep Both" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Replace" })).toBeVisible();
  await expect(page.locator(".toast-info", { hasText: "Extracting" })).toHaveCount(0);

  const helpButton = dialog.getByRole("button", {
    name: "Open Name Conflict help",
  });
  await helpButton.click();
  const manual = page.getByRole("dialog", { name: "User Manual" });
  await expect(
    manual.getByRole("heading", { name: "Working with Files" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(helpButton).toBeFocused();

  await dialog.getByRole("button", { name: "Keep Both" }).click();
  await expect(page.locator(".toast-success")).toContainText(
    "Extracted collision.zip",
  );
  await expect(getRowByName(page, "notes.txt")).toBeVisible();
  await expect(getRowByName(page, "notes (1).txt")).toBeVisible();
});

test("archive review cancels without extraction and sends only per-entry replacements", async ({ page }) => {
  await seedArchiveEntries(page);
  await page.evaluate(() => { (window as any).__archiveConflicts = ["notes.txt", "todo.txt"]; });
  const dialog = page.getByRole("dialog", { name: "Resolve name conflicts" });
  const begin = async () => {
    await openRowContextMenu(getRowByName(page, "collision.zip"));
    await visibleMenuItem(page, "Extract Here").click();
    await dialog.getByRole("button", { name: "Replace" }).click();
    await expect(dialog).toContainText("/collision.zip/todo.txt");
  };
  await begin();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(await page.evaluate(() => (window as any).__archiveInvocations)).toEqual([]);
  await begin();
  await dialog.getByRole("button", { name: "Skip" }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__archiveInvocations)).toMatchObject([{
    conflictPolicy: "keepBoth", inspectionId: "reviewed-zip",
    decisions: [{ relativePath: "notes.txt", policy: "replace" }, { relativePath: "todo.txt", policy: "skip" }],
  }]);
});

test("copy/cut/paste conflict rename flow", async ({ page }) => {
  const notesRootRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesRootRow);
  await visibleMenuItem(page, "Copy").click({ force: true });
  await expect(operationStatus(page)).toContainText("Copied notes.txt");

  const docsRow = getRowByName(page, "docs");
  await openRowContextMenu(docsRow);
  await visibleMenuItem(page, "Paste Into Folder").click({ force: true });
  await page.getByRole("dialog", { name: "Resolve name conflicts" }).getByRole("button", { name: "Keep Both" }).click();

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
  await expect(operationStatus(page)).toContainText("Cut notes.txt");

  const docsAgainRow = getRowByName(page, "docs");
  await openRowContextMenu(docsAgainRow);
  await visibleMenuItem(page, "Paste Into Folder").click({ force: true });
  await page.getByRole("dialog", { name: "Resolve name conflicts" }).getByRole("button", { name: "Keep Both" }).click();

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

  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(0);
  await expect(operationStatus(page)).toContainText("Deleted 3 items");
});

test("multi-select: dragging a selection area selects intersecting files", async ({
  page,
}) => {
  const docsRow = getRowByName(page, "docs");
  const notesRow = getRowByName(page, "notes.txt");
  const todoRow = getRowByName(page, "todo.txt");
  const firstRowBox = await docsRow.boundingBox();
  const lastRowBox = await todoRow.boundingBox();

  if (!firstRowBox || !lastRowBox) {
    throw new Error("File-list rows must be visible before marquee selection");
  }

  await page.mouse.move(firstRowBox.x + 2, firstRowBox.y - 3);
  await page.mouse.down();
  await page.mouse.move(lastRowBox.x + lastRowBox.width - 2, lastRowBox.y + lastRowBox.height - 2);
  await page.mouse.up();

  await expect(docsRow).toHaveClass(/selected/);
  await expect(notesRow).toHaveClass(/selected/);
  await expect(todoRow).toHaveClass(/selected/);
  await expect(page.locator(".file-list-footer")).toContainText("3 selected");
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");
});

async function marqueeBetweenTypeCells(page: Page, from: Locator, to: Locator) {
  const fromBox = await from.locator(".file-list-cell-type").boundingBox();
  const toBox = await to.locator(".file-list-cell-type").boundingBox();
  if (!fromBox || !toBox) throw new Error("Type cells must be visible");
  await page.mouse.move(fromBox.x + 4, fromBox.y + fromBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(toBox.x + 20, toBox.y + toBox.height / 2, { steps: 5 });
  await expect(page.locator(".file-drag-ghost")).toHaveCount(0);
  await expect(page.locator(".file-list-selection-marquee")).toBeVisible();
  await page.mouse.up();
}

test("multi-select: dragging from a non-name column draws a marquee instead of moving", async ({
  page,
}) => {
  const docsRow = getRowByName(page, "docs");
  const notesRow = getRowByName(page, "notes.txt");
  const todoRow = getRowByName(page, "todo.txt");

  await marqueeBetweenTypeCells(page, docsRow, todoRow);

  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(3);
  await expect(docsRow).toHaveClass(/selected/);
  await expect(notesRow).toHaveClass(/selected/);
  await expect(todoRow).toHaveClass(/selected/);
  await expect(page.locator(".file-list-footer")).toContainText("3 selected");
});

test("multi-select: Ctrl-marquee toggles against the existing selection", async ({
  page,
}) => {
  const docsRow = getRowByName(page, "docs");
  const notesRow = getRowByName(page, "notes.txt");
  const todoRow = getRowByName(page, "todo.txt");
  await todoRow.locator(".file-list-cell-type").click();
  await notesRow.locator(".file-list-cell-type").click({ modifiers: ["Control"] });

  await page.keyboard.down("Control");
  await marqueeBetweenTypeCells(page, docsRow, notesRow);
  await page.keyboard.up("Control");

  await expect(docsRow).toHaveClass(/selected/);
  await expect(notesRow).not.toHaveClass(/selected/);
  await expect(todoRow).toHaveClass(/selected/);
});

test("multi-select: a drag from the file name still starts a file drag", async ({
  page,
}) => {
  const notesName = getRowByName(page, "notes.txt").locator(".file-list-name");
  const box = await notesName.boundingBox();
  if (!box) throw new Error("File name must be visible");
  await page.mouse.move(box.x + 4, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + box.height * 3, { steps: 5 });
  await expect(page.locator(".file-drag-ghost")).toContainText("notes.txt");
  await expect(page.locator(".file-list-selection-marquee")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.mouse.up();
});

test("multi-select: whole-row drag setting restores legacy row drags", async ({
  page,
}) => {
  await page.evaluate(() => {
    const settingsKey = "tycho:settings";
    const settings = {
      ...JSON.parse(localStorage.getItem(settingsKey) ?? "{}"),
      fileDragFromWholeRow: true,
    };
    localStorage.setItem(settingsKey, JSON.stringify(settings));
    const profilesKey = "tycho:workspace-profiles";
    const profilesState = JSON.parse(
      localStorage.getItem(profilesKey) ?? '{"profiles":{}}',
    );
    for (const profile of Object.values(profilesState.profiles ?? {}) as Array<{
      settingsSnapshot?: object;
    }>) {
      profile.settingsSnapshot = settings;
    }
    localStorage.setItem(profilesKey, JSON.stringify(profilesState));
  });
  await page.reload();
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(3);

  const typeCell = getRowByName(page, "notes.txt").locator(".file-list-cell-type");
  const box = await typeCell.boundingBox();
  if (!box) throw new Error("Type cell must be visible");
  await page.mouse.move(box.x + 4, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + box.height * 3, { steps: 5 });
  await expect(page.locator(".file-drag-ghost")).toContainText("notes.txt");
  await expect(page.locator(".file-list-selection-marquee")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.mouse.up();
});

test("MVP2 Phase 4: delete moves to trash, toast Undo restores it, Ctrl+Z redo behavior via activity history", async ({
  page,
}) => {
  const notesRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesRow);
  await visibleMenuItem(page, "Delete").click({ force: true });

  const dialog = page.locator(".file-list-operation-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Delete file "notes.txt"?');
  await dialog.locator(".file-list-op-dialog-confirm").click();

  await expect(getRowByName(page, "notes.txt")).toHaveCount(0);

  // The toast (separate ARIA live region from the status-bar feedback)
  // carries an "Undo" action wired to the same activity-history entry.
  const toast = page.locator(".toast.toast-success", { hasText: "Deleted notes.txt" });
  await expect(toast).toBeVisible();
  await toast.locator(".toast-action", { hasText: "Undo" }).click();

  await expect(getRowByName(page, "notes.txt")).toBeVisible();
});

test("MVP2 Phase 4: Ctrl+Z undoes the most recent reversible operation globally", async ({
  page,
}) => {
  const notesRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesRow);
  await visibleMenuItem(page, "Delete").click({ force: true });
  await page.locator(".file-list-op-dialog-confirm").click();
  await expect(getRowByName(page, "notes.txt")).toHaveCount(0);

  await page.keyboard.press("ControlOrMeta+z");
  await expect(getRowByName(page, "notes.txt")).toBeVisible();
});

test("MVP2 Phase 4: Delete Permanently bypasses trash and cannot be restored via history", async ({
  page,
}) => {
  const notesRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesRow);
  await visibleMenuItem(page, "Delete Permanently").click({ force: true });

  const dialog = page.locator(".file-list-operation-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Permanently delete file "notes.txt"?');
  await dialog.locator(".file-list-op-dialog-confirm").click();

  await expect(getRowByName(page, "notes.txt")).toHaveCount(0);

  // Ctrl+Z should have nothing to undo for a permanent delete (no undo
  // closure was recorded), so the file stays gone.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(getRowByName(page, "notes.txt")).toHaveCount(0);
});

test("Alpha UX R20: Shift+Delete opens Delete Permanently; Delete moves to Trash", async ({
  page,
}) => {
  const dialog = page.locator(".file-list-operation-dialog");

  await getRowByName(page, "notes.txt").click();
  await page.keyboard.press("Shift+Delete");
  await expect(dialog).toContainText('Permanently delete file "notes.txt"?');
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await getRowByName(page, "notes.txt").click();
  await page.keyboard.press("Delete");
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText("Permanently");
});

test("MVP2 Phase 4: conflict dialog offers Overwrite/Skip/Keep Both when pasting a name collision into the displayed directory", async ({
  page,
}) => {
  const notesRow = getRowByName(page, "notes.txt");
  await openRowContextMenu(notesRow);
  await visibleMenuItem(page, "Copy").click({ force: true });

  // Paste back into the same (currently displayed) directory — "notes.txt"
  // already exists there, so the conflict dialog should appear instead of
  // silently auto-renaming.
  const tableWrap = page.locator(".file-list-table-wrap");
  await tableWrap.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 260,
    clientY: 260,
  });
  const bgMenu = page
    .locator(".tree-context-menu:visible [role='menuitem']")
    .filter({ hasText: "Paste" })
    .first();
  await bgMenu.click({ force: true });

  const conflictDialog = page.locator(".file-list-operation-dialog", {
    hasText: "Name conflict",
  });
  await expect(conflictDialog).toBeVisible();
  await expect(conflictDialog).toContainText('"notes.txt" already exists');
  await expect(conflictDialog).toContainText("Same file");
  await expect(conflictDialog.getByRole("button", { name: "Overwrite" })).toBeDisabled();

  await conflictDialog.locator("button", { hasText: "Keep Both" }).click();

  await expect(getRowByName(page, "notes (1).txt")).toBeVisible();
});
