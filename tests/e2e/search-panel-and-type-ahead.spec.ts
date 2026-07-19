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
    ];
    // Only returned by the "inside" query below, to exercise nested/tree results.
    const nestedEntry = {
      name: "inside.txt",
      path: "/cherry/inside.txt",
      isDirectory: false,
      size: 8,
      modified: 5,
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
        if (path === "/cherry") return { path, entries: [nestedEntry] };
        return { path, entries: [] };
      }
      if (cmd === "search_workspace") {
        const req = args?.request ?? {};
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
  await page
    .getByLabel("Size unit")
    .selectOption("B");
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
