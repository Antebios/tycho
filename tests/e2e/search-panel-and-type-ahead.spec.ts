import { expect, test, type Page } from "@playwright/test";

/**
 * Search side panel (relocated quick filter + advanced name/content search)
 * and hover-based type-ahead find, added alongside a rebuilt SearchView.tsx.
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
      { name: "apple.txt", path: "/apple.txt", isDirectory: false, size: 10, modified: 1 },
      { name: "Banana.txt", path: "/Banana.txt", isDirectory: false, size: 20, modified: 2 },
      { name: "cherry", path: "/cherry", isDirectory: true, size: 0, modified: 3 },
      { name: "zebra.txt", path: "/zebra.txt", isDirectory: false, size: 5, modified: 4 },
      { name: "script.rs", path: "/script.rs", isDirectory: false, size: 15, modified: 6 },
      // Shares the "a" prefix with apple.txt — needed to exercise the
      // multiple-matches-for-one-prefix regression test below.
      { name: "avocado.txt", path: "/avocado.txt", isDirectory: false, size: 12, modified: 7 },
    ];
    // Only returned by the "inside" query below, to exercise nested/tree results.
    const nestedEntry = {
      name: "inside.txt",
      path: "/cherry/inside.txt",
      isDirectory: false,
      size: 8,
      modified: 5,
    };
    // A subdirectory of "cherry", used to exercise Tree view's expand/collapse
    // (a file alone can't be expanded — this gives "cherry" a directory child).
    const vaultEntry = {
      name: "vault",
      path: "/cherry/vault",
      isDirectory: true,
      size: 0,
      modified: 9,
    };
    const vaultFile = {
      name: "treasure.txt",
      path: "/cherry/vault/treasure.txt",
      isDirectory: false,
      size: 3,
      modified: 10,
    };
    // Fixture "file contents" for content/combined-mode search: files whose
    // content mentions "TODO" (used to test combined name+content search).
    const fileContents: Record<string, string> = {
      "/apple.txt": "the quick brown fox",
      "/script.rs": "// TODO fix this",
    };

    function globToRegExp(glob: string): RegExp {
      const escaped = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      return new RegExp(`^${escaped}$`, "i");
    }

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return { name: "root", path: rootPath, isDirectory: true, children: [] };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        if (path === "/") return { path, entries: rootEntries };
        if (path === "/cherry") return { path, entries: [nestedEntry, vaultEntry] };
        if (path === "/cherry/vault") return { path, entries: [vaultFile] };
        return { path, entries: [] };
      }
      if (cmd === "cancel_workspace_search") {
        const pending = (window as any).__pendingSearch;
        if (!pending || pending.id !== args.requestId) return false;
        pending.finish();
        return true;
      }
      if (cmd === "search_workspace") {
        const req = args?.request ?? {};
        if (req.query === "slow") {
          return new Promise((resolve) => {
            (window as any).__pendingSearch = {
              id: args.requestId,
              finish: () => {
                document.documentElement.dataset.cancelledSearch = "true";
                resolve({ nameMatches: [], contentMatches: [], truncated: false });
              },
            };
          });
        }
        if (req.mode === "name") {
          const query = String(req.query ?? "").toLowerCase();
          let candidates = rootEntries.filter((e) =>
            query ? e.name.toLowerCase().includes(query) : true,
          );
          if (query && "inside.txt".includes(query)) {
            candidates = [...candidates, nestedEntry];
          }
          if (req.entryType === "files") {
            candidates = candidates.filter((e) => !e.isDirectory);
          } else if (req.entryType === "directories") {
            candidates = candidates.filter((e) => e.isDirectory);
          }
          if (typeof req.minSize === "number") {
            candidates = candidates.filter(
              (e) => e.isDirectory || e.size >= req.minSize,
            );
          }
          if (typeof req.maxSize === "number") {
            candidates = candidates.filter(
              (e) => e.isDirectory || e.size <= req.maxSize,
            );
          }
          const nameMatches = candidates.map((e) => ({
            name: e.name,
            path: e.path,
            isDirectory: e.isDirectory,
            size: e.size,
            modified: e.modified,
          }));
          return { nameMatches, contentMatches: [], truncated: false };
        }
        if (req.mode === "combined" || req.mode === "content") {
          const namePattern = String(req.namePattern ?? "").trim();
          const nameRe = namePattern ? globToRegExp(namePattern) : null;
          const query = String(req.query ?? "").toLowerCase();
          const contentMatches = Object.entries(fileContents)
            .filter(([path]) => !nameRe || nameRe.test(path.split("/").pop() ?? ""))
            .filter(([, text]) => !query || text.toLowerCase().includes(query))
            .map(([path, text]) => ({
              path,
              name: path.split("/").pop() ?? path,
              lineNumber: 1,
              lineText: text,
              matchStart: 0,
              matchEnd: text.length,
            }));
          return { nameMatches: [], contentMatches, truncated: false };
        }
        return {
          nameMatches: [],
          contentMatches: [],
          truncated: false,
        };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}


test("superseding an active search cancels its native walk and ignores the late response", async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await page.locator('[title="Search"]').click();
  await page.getByRole("button", { name: "Advanced Search" }).click();
  const input = page.getByLabel("Filenames to include");
  await input.fill("slow");
  await input.press("Enter");
  await expect(page.getByText("Searching…")).toBeVisible();
  await input.fill("zebra");
  await input.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-cancelled-search", "true");
  await expect(page.locator(".search-panel")).toContainText("zebra");
  await expect(page.getByText("No matches found.")).toHaveCount(0);
});

test("quick filter lives in the Search side panel and filters the active file lister", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  // Toolbar no longer has the quick filter input.
  await expect(page.locator(".global-toolbar-search")).toHaveCount(0);

  await page.locator('[title="Search"]').click();
  const searchPanelFilterInput = page.locator(
    ".search-panel .file-list-search-input",
  );
  await expect(searchPanelFilterInput).toBeVisible();

  await searchPanelFilterInput.fill("app");

  await expect(page.locator(".file-list-row", { hasText: "apple.txt" })).toBeVisible();
  await expect(page.locator(".file-list-row", { hasText: "Banana.txt" })).toHaveCount(0);
});

test("gathers checked or all distinct Search results into new and existing Libraries", async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await page.locator('[title="Search"]').click();
  await page.getByRole("button", { name: "Advanced Search" }).click();
  await page.getByLabel("Filenames to include").fill(".txt");
  await page.keyboard.press("Enter");
  const checked = page.getByLabel("Select result: /apple.txt");
  await checked.check();
  await page.getByLabel("View results as tree").check();
  await expect(checked).toBeChecked();
  await page.getByRole("button", { name: "Add selected (1)" }).click();
  const dialog = page.getByRole("dialog", { name: "New Library" });
  await dialog.getByLabel("Library name").fill("Gathered");
  await page.keyboard.press("Escape");
  const libraries = () => page.evaluate(() =>
    JSON.parse(localStorage.getItem("tycho:workspace-state")!).libraries ?? [],
  );
  expect(await libraries()).toEqual([]);
  await page.getByRole("button", { name: "Add selected (1)" }).click();
  await dialog.getByLabel("Library name").fill("Gathered");
  await dialog.getByRole("button", { name: "Create" }).click();
  expect((await libraries())[0].members).toEqual(["/apple.txt"]);
  await page.getByRole("button", { name: "Add all results (5)" }).click();
  expect((await libraries())[0].members).toEqual([
    "/apple.txt", "/Banana.txt", "/zebra.txt", "/avocado.txt", "/cherry/inside.txt",
  ]);
  await page.getByLabel("Filenames to include").fill("*.rs");
  await page.getByLabel("Search file contents").fill("TODO");
  await page.keyboard.press("Enter");
  await page.getByLabel("Select result: /script.rs").check();
  await page.getByRole("button", { name: "Add selected (1)" }).click();
  expect((await libraries())[0].members).toContain("/script.rs");
});

test("advanced filename search returns results and navigates to the match on click", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await page.locator('[title="Search"]').click();
  await page.getByRole("button", { name: "Advanced Search" }).click();

  await page.getByLabel("Filenames to include").fill("zebra");
  await page.keyboard.press("Enter");

  const result = page.locator(".search-result-item", { hasText: "zebra.txt" });
  await expect(result).toBeVisible();

  await result.click();

  await expect(page.locator(".file-list-row.selected", { hasText: "zebra.txt" })).toBeVisible();
});

test("advanced search combines a filename pattern with a content query", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await page.locator('[title="Search"]').click();
  await page.getByRole("button", { name: "Advanced Search" }).click();

  // Content query alone (no filename pattern) matches every file mentioning "TODO".
  await page.getByLabel("Search file contents").fill("TODO");
  await page.keyboard.press("Enter");
  await expect(
    page.locator(".search-result-group-header", { hasText: "script.rs" }),
  ).toBeVisible();

  // Narrowing to *.txt files excludes script.rs even though its content matches.
  await page.getByLabel("Filenames to include").fill("*.txt");
  await page.keyboard.press("Enter");
  await expect(
    page.locator(".search-result-group-header", { hasText: "script.rs" }),
  ).toHaveCount(0);
  await expect(page.locator(".search-result-group")).toHaveCount(0);

  // Narrowing to *.rs files finds script.rs's content match and can navigate to it.
  await page.getByLabel("Filenames to include").fill("*.rs");
  await page.keyboard.press("Enter");
  const snippet = page.locator(".search-result-snippet", { hasText: "TODO" });
  await expect(snippet).toBeVisible();
  await snippet.click();
  await expect(
    page.locator(".file-list-row.selected", { hasText: "script.rs" }),
  ).toBeVisible();
});

test("advanced search metadata filters narrow results by entry type and size", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await page.locator('[title="Search"]').click();
  await page.getByRole("button", { name: "Advanced Search" }).click();

  // Blank query + "Folders only" should browse-by-metadata and return "cherry".
  await page.getByRole("button", { name: "Folders only" }).click();
  await page.locator(".search-run-btn").click();

  await expect(
    page.locator(".search-result-item", { hasText: "cherry" }),
  ).toBeVisible();
  await expect(page.locator(".search-result-item")).toHaveCount(1);

  // Switch to "Files only" + a size range that only matches Banana.txt (20 bytes).
  await page.getByRole("button", { name: "Files & folders" }).click();
  await page.getByRole("button", { name: "Files only" }).click();
  await page.getByLabel("Minimum size").fill("18");
  await page.getByLabel("Maximum size").fill("25");
  await page.getByRole("button", { name: "Size unit" }).click();
  await page.getByRole("option", { name: "B", exact: true }).click();
  await page.locator(".search-run-btn").click();

  await expect(
    page.locator(".search-result-item", { hasText: "Banana.txt" }),
  ).toBeVisible();
  await expect(page.locator(".search-result-item")).toHaveCount(1);
});

test("advanced search results can be viewed as a tree mirroring folder hierarchy", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await page.locator('[title="Search"]').click();
  await page.getByRole("button", { name: "Advanced Search" }).click();
  await page.locator('label:has-text("Include subdirectories") input').check();
  await page.locator('label:has-text("View results as tree") input').check();

  await page.getByLabel("Filenames to include").fill("inside");
  await page.keyboard.press("Enter");

  // The nested match should appear nested under an (unmatched) "cherry" folder node.
  const folderRow = page.locator(".search-tree-dir-label", { hasText: "cherry" });
  await expect(folderRow).toBeVisible();
  const nestedFile = page.locator(".search-result-item", { hasText: "inside.txt" });
  await expect(nestedFile).toBeVisible();

  // Collapsing the folder hides the nested file.
  await page.locator(".search-tree-caret-btn").click();
  await expect(nestedFile).toBeHidden();

  // Expanding it again shows the file, and clicking it navigates + selects it.
  await page.locator(".search-tree-caret-btn").click();
  await expect(nestedFile).toBeVisible();
  await nestedFile.click();
  await expect(
    page.locator(".file-list-row.selected", { hasText: "inside.txt" }),
  ).toBeVisible();
});

test("hover type-ahead selects the first matching entry without clicking or showing an input", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  const row = page.locator(".file-list-row", { hasText: "cherry" });
  await expect(row).toBeVisible();

  // Hover only — no click/focus.
  await row.hover();
  await page.keyboard.press("c");
  await page.keyboard.press("h");
  await page.keyboard.press("e");

  await expect(page.locator(".file-list-row.selected", { hasText: "cherry" })).toBeVisible();

  // No visible type-ahead input should appear anywhere in the pane.
  await expect(page.locator('[data-pane="primary"] input[type="text"]:visible')).toHaveCount(0);
});

test("type-ahead buffer resets on mouse click so a stale buffer doesn't affect the next selection", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  const cherryRow = page.locator(".file-list-row", { hasText: "cherry" });
  await cherryRow.hover();
  await page.keyboard.press("c");
  await expect(page.locator(".file-list-row.selected", { hasText: "cherry" })).toBeVisible();

  // Any mouse action resets the buffer.
  const appleRow = page.locator(".file-list-row", { hasText: "apple.txt" });
  await appleRow.click();
  await expect(page.locator(".file-list-row.selected", { hasText: "apple.txt" })).toBeVisible();

  // Typing "z" fresh (not "cz") should jump straight to zebra.txt, proving
  // the earlier "c" buffer did not persist across the click.
  await appleRow.hover();
  await page.keyboard.press("z");
  await expect(page.locator(".file-list-row.selected", { hasText: "zebra.txt" })).toBeVisible();
});

test("type-ahead keeps working after the mouse leaves the pane (sticky hover), and the status bar shows feedback", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  const cherryRow = page.locator(".file-list-row", { hasText: "cherry" });
  await cherryRow.hover();

  // Move the mouse away from the file-list pane entirely (e.g. onto the
  // activity bar) — previously this cleared `hoveredPane` and silently
  // dropped every subsequent keystroke with zero feedback, which looked
  // exactly like the app hanging.
  await page.locator(".activity-bar").hover();

  await page.keyboard.press("c");
  await page.keyboard.press("h");
  await page.keyboard.press("e");

  await expect(
    page.locator(".file-list-row.selected", { hasText: "cherry" }),
  ).toBeVisible();

  // The status bar shows the live type-ahead buffer as feedback.
  await expect(page.locator(".status-item-type-ahead")).toContainText(
    'Find: "che"',
  );
  await expect(page.locator(".status-item-type-ahead")).not.toHaveClass(
    /is-no-match/,
  );
});

test("status bar shows a 'no match' indicator when the type-ahead buffer matches nothing", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  const row = page.locator(".file-list-row", { hasText: "cherry" });
  await row.hover();

  await page.keyboard.press("q");
  await page.keyboard.press("q");
  await page.keyboard.press("q");

  await expect(page.locator(".status-item-type-ahead")).toContainText(
    'Find: "qqq"',
  );
  await expect(page.locator(".status-item-type-ahead")).toContainText(
    "no match",
  );
  await expect(page.locator(".status-item-type-ahead")).toHaveClass(
    /is-no-match/,
  );
});

test("typing a prefix shared by multiple entries settles on one match instead of hanging", async ({
  page,
}) => {
  // Regression test for an infinite-loop bug: the type-ahead effect read
  // `selectedIndex` reactively AND wrote it via `selectEntry`, so when a
  // buffer (e.g. "a") matched more than one entry ("apple.txt" and
  // "avocado.txt"), each selection change re-triggered the same effect,
  // which resolved the *next* match after the new index and selected it,
  // forever ping-ponging the selection between the two entries and
  // pegging the main thread — indistinguishable from the app freezing.
  await installMockTauri(page);
  await page.goto("/");

  const row = page.locator(".file-list-row", { hasText: "cherry" });
  await row.hover();
  await page.keyboard.press("a");

  // If the effect were looping, the page would never settle and this
  // assertion would time out instead of passing quickly.
  await expect(page.locator(".status-item-type-ahead")).toContainText(
    'Find: "a"',
  );
  await expect(page.locator(".status-item-type-ahead")).not.toHaveClass(
    /is-no-match/,
  );
  const selected = page.locator(".file-list-row.selected");
  await expect(selected).toHaveCount(1);
  await expect(selected).toContainText(/apple\.txt|avocado\.txt/);

  // The page should remain responsive: a follow-up keystroke narrowing the
  // buffer to "av" must be processed promptly and land on avocado.txt.
  await page.keyboard.press("v");
  await expect(
    page.locator(".file-list-row.selected", { hasText: "avocado.txt" }),
  ).toBeVisible();
});

test("tree view mode expands directories in place and shows the same metadata columns as list view", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  // The breadcrumb bar (which hosts the List/Tree/Icon/Grid view mode
  // buttons) is only rendered for a non-root path, so navigate into
  // "cherry" first — it has a "vault" subdirectory to exercise expand.
  await page
    .locator(".file-list-row", { hasText: "cherry" })
    .dblclick();
  await expect(page.locator(".file-list-breadcrumb")).toBeVisible();

  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await palette.locator(".command-palette-input").fill(">file lister tree");
  await palette.getByRole("option", { name: "File Lister: Tree View" }).click();

  // Metadata columns (Type/Modified/Size) must render for Tree view, same
  // as List view — previously Tree view only rendered a Name column.
  await expect(
    page.locator(".file-list-header-row .file-list-column-type"),
  ).toBeVisible();
  await expect(
    page.locator(".file-list-header-row .file-list-column-modified"),
  ).toBeVisible();
  await expect(
    page.locator(".file-list-header-row .file-list-column-size"),
  ).toBeVisible();

  const vaultRow = page.locator(".file-list-row", { hasText: "vault" });
  await expect(vaultRow.locator(".file-list-cell-type")).toContainText(
    "Folder",
  );

  // Nothing is expanded yet — the nested "treasure.txt" child isn't rendered.
  await expect(
    page.locator(".file-list-row", { hasText: "treasure.txt" }),
  ).toHaveCount(0);

  // Clicking the twisty (not the row itself) expands "vault" in place and
  // lazily loads its children, without changing the top-level selection.
  await vaultRow.locator(".content-tree-twisty").click();
  const treasureRow = page.locator(".file-list-row", {
    hasText: "treasure.txt",
  });
  await expect(treasureRow).toBeVisible();
  await expect(treasureRow.locator(".file-list-cell-size")).not.toHaveText(
    "",
  );

  // Clicking the twisty again collapses it back.
  await vaultRow.locator(".content-tree-twisty").click();
  await expect(
    page.locator(".file-list-row", { hasText: "treasure.txt" }),
  ).toHaveCount(0);
});

test("tree view arrow keys move selection within the tree and expand/collapse the active directory", async ({
  page,
}) => {
  await installMockTauri(page);
  await page.goto("/");

  await page.locator(".file-list-row", { hasText: "cherry" }).dblclick();
  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await palette.locator(".command-palette-input").fill(">file lister tree");
  await palette.getByRole("option", { name: "File Lister: Tree View" }).click();

  // Tree mode groups directories before files, so selecting inside.txt first
  // requires moving up to reach the directory row.
  const insideRow = page.locator(".file-list-row", { hasText: "inside.txt" });
  const vaultRow = page.locator(".file-list-row", { hasText: "vault" });
  const treasureRow = page.locator(".file-list-row", {
    hasText: "treasure.txt",
  });

  // Establish focus + a baseline selection by clicking the first row.
  await insideRow.click();
  await expect(insideRow).toHaveClass(/selected/);

  // Up moves to "vault" (directory group is above files).
  await page.keyboard.press("ArrowUp");
  await expect(vaultRow).toHaveClass(/selected/);
  await expect(insideRow).not.toHaveClass(/selected/);

  // Right expands "vault" (it's a directory) and reveals its child.
  await expect(treasureRow).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(treasureRow).toBeVisible();
  // Right again on an already-expanded directory is a no-op.
  await page.keyboard.press("ArrowRight");
  await expect(treasureRow).toBeVisible();

  // Down moves into the now-visible nested child.
  await page.keyboard.press("ArrowDown");
  await expect(treasureRow).toHaveClass(/selected/);

  // Left on a file (not a directory) does nothing — still expanded, still on treasureRow.
  await page.keyboard.press("ArrowLeft");
  await expect(treasureRow).toBeVisible();
  await expect(treasureRow).toHaveClass(/selected/);

  // Up moves back to "vault".
  await page.keyboard.press("ArrowUp");
  await expect(vaultRow).toHaveClass(/selected/);

  // Left collapses "vault", hiding its child.
  await page.keyboard.press("ArrowLeft");
  await expect(treasureRow).toHaveCount(0);
  // Left again on an already-collapsed directory is a no-op (no error, stays collapsed).
  await page.keyboard.press("ArrowLeft");
  await expect(treasureRow).toHaveCount(0);
  await expect(vaultRow).toHaveClass(/selected/);
});

test("Search filters stay usable in a narrow panel", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".workspace-shell")).toBeVisible();
  await page.locator('.activity-btn[aria-label="Search"]').click();
  await page.getByRole("button", { name: "Advanced Search" }).click();
  const filters = page.locator(".grid-left .search-metadata-filters");
  await expect(filters).toBeVisible();

  // Drag the Primary dock to its minimum width.
  const handle = page.locator(".grid-left .panel-resize-handle");
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 400, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();

  const overflow = await filters.evaluate((el) => {
    const limit = el.getBoundingClientRect().right + 1;
    return Array.from(el.querySelectorAll<HTMLElement>("input, button, select, .app-select-trigger"))
      .filter((child) => child.getBoundingClientRect().right > limit)
      .map((child) => child.getAttribute("aria-label") ?? child.textContent);
  });
  expect(overflow).toEqual([]);

  for (const name of ["Files & folders", "Files only", "Folders only"]) {
    const button = filters.getByRole("button", { name });
    const fits = await button.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(fits, `${name} label fits`).toBe(true);
  }
  for (const name of ["Modified after", "Created before"]) {
    const width = (await filters.getByLabel(name).boundingBox())!.width;
    expect(width).toBeGreaterThan(110);
  }
});
