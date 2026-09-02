import { expect, test, type Page } from "@playwright/test";

/**
 * MVP2 Phase 6: real Favorites + Recent sections, and
 * Directory Hotlist keyboard-shortcut assignment/navigation (§7, §18).
 */
async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    let trashEntries = [
      {
        name: "draft.txt",
        path: "tycho://trash-item/item-1",
        isDirectory: false,
        size: 42,
        modified: 1_700_000_000,
        created: 0,
        accessed: 0,
        readonly: false,
        originalPath: "/alpha/draft.txt",
        trashId: "item-1",
        isTrashed: true,
      },
    ];
    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "get_sidebar_locations") {
        return {
          platform: "linux",
          sections: [
            {
              id: "places",
              label: "Places",
              source: "platform",
              hideWhenEmpty: false,
              items: [
                {
                  id: "place:home",
                  label: "Home",
                  path: "/",
                  uri: null,
                  icon: "home",
                  kind: "place",
                  removable: false,
                  readOnly: false,
                  totalBytes: null,
                  freeBytes: null,
                  target: null,
                },
              ],
            },
            {
              id: "favorites",
              label: "Favorites",
              source: "workspace",
              hideWhenEmpty: false,
              items: [],
            },
            {
              id: "devices",
              label: "Devices",
              source: "platform",
              hideWhenEmpty: false,
              items: [],
            },
            {
              id: "network",
              label: "Network",
              source: "platform",
              hideWhenEmpty: false,
              items: [],
            },
            {
              id: "recent",
              label: "Recent",
              source: "workspace",
              hideWhenEmpty: false,
              items: [],
            },
            {
              id: "trash",
              label: "Trash",
              source: "workspace",
              hideWhenEmpty: false,
              items: [],
            },
          ],
          warning: null,
        };
      }
      if (cmd === "read_dir_tree") {
        const rootPath = args?.rootPath ?? "/";
        return {
          name: "root",
          path: rootPath,
          isDirectory: true,
          children: [
            { name: "alpha", path: "/alpha", isDirectory: true, children: [] },
            { name: "beta", path: "/beta", isDirectory: true, children: [] },
          ],
        };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        return { path, entries: [] };
      }
      if (cmd === "list_trash") {
        return { path: "tycho://trash", entries: trashEntries };
      }
      if (cmd === "restore_trash_item") {
        trashEntries = trashEntries.filter((entry) => entry.trashId !== args?.trashId);
        return undefined;
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

async function expandHomeLocation(page: Page) {
  const home = page.locator('[data-tree-id="location:places:place:home"]');
  await expect(home).toBeVisible();
  await home.locator(".file-tree-trigger").click();
  await expect(
    page.locator('.file-tree [data-tree-id$=":/alpha"]'),
  ).toBeVisible();
}

/**
 * Network, Recent and Trash start collapsed on a fresh profile, so any
 * assertion about their contents has to open them first.
 */
async function expandSection(page: Page, sectionId: string) {
  const section = page.locator(`[data-tree-id="section:${sectionId}"]`);
  await expect(section).toBeVisible();
  if ((await section.getAttribute("aria-expanded")) === "true") return;
  await section.locator(".file-tree-trigger").click();
  await expect(section).toHaveAttribute("aria-expanded", "true");
}

test.describe("MVP2 Phase 6: Favorites, Recent Locations, Directory Hotlist", () => {
  test("shows canonical Linux sections and the virtual Trash location", async ({
    page,
  }) => {
    await installMockTauri(page);
    await page.goto("/");

    await expect(page.locator(".workspace-shell")).toBeVisible();
    await expect
      .poll(() =>
        page.locator('[data-tree-id^="section:"]').evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("data-tree-id")),
        ),
      )
      .toEqual([
        "section:places",
        "section:favorites",
        "section:devices",
        "section:network",
        "section:recent",
        "section:trash",
      ]);
    await expect(page.getByText("No devices available", { exact: true })).toBeVisible();
    await expandSection(page, "network");
    await expect(
      page.getByText("No network locations", { exact: true }),
    ).toBeVisible();
    await expandSection(page, "trash");
    await expect(
      page.locator('[data-tree-id="location:trash:trash"]'),
    ).toBeVisible();
  });

  test("browses virtual Trash and restores the exact selected item", async ({ page }) => {
    await installMockTauri(page);
    await page.goto("/");

    await expandSection(page, "trash");
    const trash = page.locator('[data-tree-id="location:trash:trash"]');
    await trash.click();
    await expect(page.getByText("draft.txt", { exact: true })).toBeVisible();

    await page.getByText("draft.txt", { exact: true }).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Restore", exact: true }).click();
    await expect(page.getByText("Trash is empty", { exact: true })).toBeVisible();
  });

  test("pin a folder via the tree context menu and unpin it", async ({ page }) => {
    await installMockTauri(page);
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    await expandHomeLocation(page);

    const alphaRow = page.locator(".file-tree .file-tree-node", {
      hasText: "alpha",
    });
    await expect(alphaRow).toBeVisible();
    await alphaRow.click({ button: "right" });

    const menu = page.locator(".tree-context-menu");
    await expect(menu).toBeVisible();
    await menu.getByText("Add to Favorites", { exact: true }).click();

    const favoriteAlpha = page.locator(
      '[data-tree-id^="location:favorites:"]',
      { hasText: "alpha" },
    );
    await expect(favoriteAlpha).toBeVisible();

    // Unpin via the favorite item's own context menu.
    await favoriteAlpha.click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByText("Remove from Favorites", { exact: true })
      .click();

    await expect(
      page.locator('[data-tree-id^="location:favorites:"]', {
        hasText: "alpha",
      }),
    ).toHaveCount(0);
  });

  test("recent locations populates as the user navigates", async ({
    page,
  }) => {
    await installMockTauri(page);
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    await expandHomeLocation(page);

    const alphaRow = page.locator(".file-tree .file-tree-node", {
      hasText: "alpha",
    });
    await alphaRow.click();

    await expandSection(page, "recent");
    await expect(
      page.locator('[data-tree-id^="location:recent:"]', { hasText: "alpha" }),
    ).toBeVisible();
  });

  test("assign a keyboard shortcut to a favorite and navigate with it", async ({
    page,
  }) => {
    await installMockTauri(page);
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    await expandHomeLocation(page);

    const alphaRow = page.locator(".file-tree .file-tree-node", {
      hasText: "alpha",
    });
    await alphaRow.click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByText("Add to Favorites", { exact: true })
      .click();

    await page
      .locator('[data-tree-id^="location:favorites:"]', { hasText: "alpha" })
      .click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByText("Assign Keyboard Shortcut…", { exact: true })
      .click();

    await page.keyboard.press("d");
    await expect(page.getByText(/Assigned Ctrl\+Alt\+D/)).toBeVisible();

    // Navigate to a different folder first, then jump back via the hotkey.
    const betaRow = page.locator(".file-tree .file-tree-node", { hasText: "beta" });
    await betaRow.click();

    await page.keyboard.down("Control");
    await page.keyboard.down("Alt");
    await page.keyboard.press("d");
    await page.keyboard.up("Alt");
    await page.keyboard.up("Control");

    await expect(page.locator(".file-list-tab.is-active")).toContainText(
      "alpha",
    );
  });

  test("assigning a conflicting hotkey shows an error and does not overwrite", async ({
    page,
  }) => {
    await installMockTauri(page);
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    await expandHomeLocation(page);

    for (const name of ["alpha", "beta"]) {
      const row = page.locator(".file-tree .file-tree-node", { hasText: name });
      await row.click({ button: "right" });
      await page
        .locator(".tree-context-menu")
        .getByText("Add to Favorites", { exact: true })
        .click();
    }

    await page
      .locator('[data-tree-id^="location:favorites:"]', { hasText: "alpha" })
      .click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByText("Assign Keyboard Shortcut…", { exact: true })
      .click();
    await page.keyboard.press("d");
    await expect(page.getByText(/Assigned Ctrl\+Alt\+D/)).toBeVisible();

    await page
      .locator('[data-tree-id^="location:favorites:"]', { hasText: "beta" })
      .click({ button: "right" });
    await page
      .locator(".tree-context-menu")
      .getByText("Assign Keyboard Shortcut…", { exact: true })
      .click();
    await page.keyboard.press("d");

    await expect(
      page.getByText(/already assigned to "alpha"/),
    ).toBeVisible();
  });
});
