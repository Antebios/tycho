import { expect, test, type Page } from "@playwright/test";

async function installMockTauri(page: Page, openPaths: string[]) {
  await page.addInitScript((paths) => {
    if (!sessionStorage.getItem("tycho:test-tab-groups-seeded")) {
      localStorage.setItem(
        "tycho:workspace-state",
        JSON.stringify({
          version: 1,
          openPaths: paths,
          activePath: paths[paths.length - 1],
          selectedPath: paths[paths.length - 1],
        }),
      );
      sessionStorage.setItem("tycho:test-tab-groups-seeded", "true");
    }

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

test("saves a pane group, restores it to secondary, and preserves right-click access", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  const primary = page.locator('[data-pane="primary"]');
  await expect(primary.locator(".file-list-tab")).toHaveCount(2);

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Save Tab Group..." }).click();
  const saveDialog = page.getByRole("dialog", { name: "Save Tab Group" });
  await saveDialog.locator("..").click({ position: { x: 4, y: 4 } });
  await expect(saveDialog).toBeVisible();
  const groupNameInput = saveDialog.getByLabel("Group name");
  const cancelButton = saveDialog.getByRole("button", { name: "Cancel" });
  const saveButton = saveDialog.getByRole("button", { name: "Save group", exact: true });
  await expect(saveDialog).toHaveCSS("width", "440px");
  await expect(groupNameInput).toHaveCSS("height", "36px");
  const cancelBox = await cancelButton.boundingBox();
  const saveBox = await saveButton.boundingBox();
  expect(cancelBox?.y).toBe(saveBox?.y);
  expect(cancelBox?.width).toBeLessThan(140);
  expect(saveBox?.width).toBeLessThan(140);
  await groupNameInput.fill("Research");
  const helpButton = saveDialog.getByRole("button", {
    name: "Open Tab Groups help",
  });
  await helpButton.click();
  const manual = page.getByRole("dialog", { name: "User Manual" });
  await expect(
    manual.getByRole("heading", { name: "Tabs and Split Panes" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(saveDialog).toBeVisible();
  await expect(groupNameInput).toHaveValue("Research");
  await expect(helpButton).toBeFocused();
  await saveButton.click();

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Open Saved Tab Group..." }).click();
  const openDialog = page.getByRole("dialog", { name: "Open Saved Tab Group" });
  await expect(openDialog.locator("select")).toHaveCount(3);
  for (const select of await openDialog.locator("select").all()) {
    await expect(select).toHaveCSS("height", "36px");
  }
  await openDialog.getByLabel("Target pane").selectOption("secondary");
  await openDialog.getByRole("button", { name: "Open group", exact: true }).click();

  const secondary = page.locator('[data-pane="secondary"]');
  await expect(secondary).toBeVisible();
  await expect(secondary.locator(".file-list-tab")).toHaveCount(2);
  await expect(secondary.locator(".file-list-tab").first()).toContainText("alpha");
  await expect(secondary.locator(".file-list-tab").nth(1)).toContainText("beta");

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();
  const settingsDialog = page.locator(".settings-dialog");
  await expect(settingsDialog.getByText("Research (2)")).toBeVisible();
  await settingsDialog
    .getByRole("checkbox", { name: "Show Tab actions button in each tab bar" })
    .uncheck();
  await settingsDialog.getByRole("button", { name: "Close settings" }).click();

  await expect(primary.getByRole("button", { name: "Primary tab actions" })).toHaveCount(0);
  await expect(secondary.getByRole("button", { name: "Secondary tab actions" })).toHaveCount(0);

  await primary.getByRole("button", { name: "New primary tab" }).click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Save Tab Group..." })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.keyboard.press("Control+Shift+p");
  const palette = page.locator(".command-palette");
  await palette.locator(".command-palette-input").fill("tab group");
  await expect(
    palette.getByRole("option", { name: /Save Tab Group\.\.\./ }),
  ).toBeVisible();
  await expect(
    palette.getByRole("option", { name: /Save Tab Group and Close\.\.\./ }),
  ).toBeVisible();
  await expect(
    palette.getByRole("option", { name: /Open Saved Tab Group\.\.\./ }),
  ).toBeVisible();
});

test("save and close keeps the active tab in a lone primary pane", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  const primary = page.locator('[data-pane="primary"]');
  await expect(primary.locator(".file-list-tab")).toHaveCount(2);

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page
    .getByRole("menuitem", { name: "Save Tab Group and Close..." })
    .click();
  const saveDialog = page.getByRole("dialog", {
    name: "Save Tab Group and Close",
  });
  await saveDialog.getByLabel("Group name").fill("Primary Work");
  await expect(
    saveDialog.getByText(
      "The active tab will stay open because the primary pane cannot be empty.",
    ),
  ).toBeVisible();
  await saveDialog
    .getByRole("button", { name: "Save and close", exact: true })
    .click();

  await expect(primary.locator(".file-list-tab")).toHaveCount(1);
  await expect(primary.locator(".file-list-tab").first()).toContainText("beta");

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();
  const settingsDialog = page.locator(".settings-dialog");
  await settingsDialog.getByText("Primary Work (2)").click();
  await expect(settingsDialog.getByText("/alpha", { exact: true })).toBeVisible();
  await expect(settingsDialog.getByText("/beta", { exact: true })).toBeVisible();
});

test("save and close from secondary closes the split and keeps primary tabs", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await page.locator('[title="Split vertically"]').click();
  await expect(secondary.locator(".file-list-tab")).toHaveCount(1);

  await secondary
    .getByRole("button", { name: "Secondary tab actions" })
    .click();
  await page
    .getByRole("menuitem", { name: "Save Tab Group and Close..." })
    .click();
  const saveDialog = page.getByRole("dialog", {
    name: "Save Tab Group and Close",
  });
  await saveDialog.getByLabel("Group name").fill("Secondary Work");
  await expect(
    saveDialog.getByText("The secondary pane will close after saving."),
  ).toBeVisible();
  await saveDialog
    .getByRole("button", { name: "Save and close", exact: true })
    .click();

  await expect(page.locator(".split-pane")).toHaveCount(0);
  await expect(primary.locator(".file-list-tab")).toHaveCount(2);

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();
  const settingsDialog = page.locator(".settings-dialog");
  await settingsDialog.getByText("Secondary Work (1)").click();
  await expect(settingsDialog.getByText("/beta", { exact: true })).toBeVisible();
});

test("save and close from primary promotes secondary and saves every primary tab", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await page.locator('[title="Split vertically"]').click();
  await expect(secondary.locator(".file-list-tab")).toHaveCount(1);

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page
    .getByRole("menuitem", { name: "Save Tab Group and Close..." })
    .click();
  const saveDialog = page.getByRole("dialog", {
    name: "Save Tab Group and Close",
  });
  await saveDialog.getByLabel("Group name").fill("Primary Split Work");
  await expect(
    saveDialog.getByText(
      "The secondary pane will become the primary pane after saving.",
    ),
  ).toBeVisible();
  await saveDialog
    .getByRole("button", { name: "Save and close", exact: true })
    .click();

  await expect(page.locator(".split-pane")).toHaveCount(0);
  await expect(primary.locator(".file-list-tab")).toHaveCount(1);
  await expect(primary.locator(".file-list-tab").first()).toContainText("beta");

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();
  const settingsDialog = page.locator(".settings-dialog");
  await settingsDialog.getByText("Primary Split Work (2)").click();
  await expect(settingsDialog.getByText("/alpha", { exact: true })).toBeVisible();
  await expect(settingsDialog.getByText("/beta", { exact: true })).toBeVisible();
});

test("add and replace restore fresh tabs with newest-first closed-tab recovery", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  const primary = page.locator('[data-pane="primary"]');
  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Save Tab Group..." }).click();
  let dialog = page.getByRole("dialog", { name: "Save Tab Group" });
  await dialog.getByLabel("Group name").fill("Restore Work");
  await dialog.getByRole("button", { name: "Save group", exact: true }).click();

  await primary.locator(".file-list-tab").nth(1).click();
  await primary.getByTitle("Edit full path").click();
  await primary.getByLabel("Edit current path").fill("/delta");
  await primary.getByLabel("Edit current path").press("Enter");
  await primary.locator(".file-list-tab").first().click();
  await primary.getByTitle("Edit full path").click();
  await primary.getByLabel("Edit current path").fill("/gamma");
  await primary.getByLabel("Edit current path").press("Enter");
  await expect(primary.locator('.file-list-tab[title="/gamma"]')).toHaveCount(1);
  await expect(primary.locator('.file-list-tab[title="/delta"]')).toHaveCount(1);

  for (let restoreIndex = 0; restoreIndex < 2; restoreIndex += 1) {
    await primary.getByRole("button", { name: "Primary tab actions" }).click();
    await page.getByRole("menuitem", { name: "Open Saved Tab Group..." }).click();
    dialog = page.getByRole("dialog", { name: "Open Saved Tab Group" });
    await dialog.getByRole("button", { name: "Open group", exact: true }).click();
  }

  await expect(primary.locator(".file-list-tab")).toHaveCount(6);
  await expect(primary.locator('.file-list-tab[title="/alpha"]')).toHaveCount(2);
  await expect(primary.locator('.file-list-tab[title="/beta"]')).toHaveCount(2);

  await page.keyboard.press("Control+w");
  await expect(primary.locator(".file-list-tab")).toHaveCount(5);
  await expect(primary.locator('.file-list-tab[title="/beta"]')).toHaveCount(1);
  await page.keyboard.press("Control+Shift+t");
  await expect(primary.locator(".file-list-tab")).toHaveCount(6);
  await expect(primary.locator('.file-list-tab[title="/beta"]')).toHaveCount(2);

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Open Saved Tab Group..." }).click();
  dialog = page.getByRole("dialog", { name: "Open Saved Tab Group" });
  await dialog.getByLabel("Open mode").selectOption("replace");
  await dialog.getByRole("button", { name: "Open group", exact: true }).click();

  await expect(primary.locator(".file-list-tab")).toHaveCount(2);
  await page.keyboard.press("Control+Shift+t");
  await expect(primary.locator(".file-list-tab")).toHaveCount(3);
  await expect(primary.locator(".file-list-tab").last()).toHaveAttribute(
    "title",
    "/beta",
  );
  await page.keyboard.press("Control+Shift+t");
  await expect(primary.locator(".file-list-tab")).toHaveCount(4);
  await expect(primary.locator(".file-list-tab").last()).toHaveAttribute(
    "title",
    "/alpha",
  );
});

test("manages saved groups from Settings with validation and final-tab protection", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  const primary = page.locator('[data-pane="primary"]');
  for (const groupName of ["Work", "Research"]) {
    await primary.getByRole("button", { name: "Primary tab actions" }).click();
    await page.getByRole("menuitem", { name: "Save Tab Group..." }).click();
    const saveDialog = page.getByRole("dialog", { name: "Save Tab Group" });
    await saveDialog.getByLabel("Group name").fill(groupName);
    await saveDialog.getByRole("button", { name: "Save group", exact: true }).click();
  }

  await primary.getByRole("button", { name: "New primary tab" }).click();
  await expect(primary.locator(".file-list-tab")).toHaveCount(3);
  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();

  const settingsDialog = page.locator(".settings-dialog");
  let work = settingsDialog.locator("details").filter({ hasText: "Work (2)" });
  await work.locator("summary").click();
  await work.getByRole("button", { name: "Rename", exact: true }).click();
  const nameInput = work.getByLabel("Group name");
  await nameInput.fill("research");
  await work.getByRole("button", { name: "Save name" }).click();
  await expect(work.getByRole("alert")).toHaveText("Enter a unique group name.");
  await nameInput.fill(" ");
  await work.getByRole("button", { name: "Save name" }).click();
  await expect(work.getByRole("alert")).toHaveText("Enter a unique group name.");
  await nameInput.fill("Archive");
  await work.getByRole("button", { name: "Save name" }).click();
  await expect(settingsDialog).toBeVisible();

  let archive = settingsDialog.locator("details[open]");
  await expect(archive.locator("summary")).toHaveText("Archive (2)");
  await archive.getByRole("button", { name: "Refresh from Primary" }).click();
  archive = settingsDialog.locator("details[open]");
  await expect(archive.locator("li")).toHaveCount(3);

  await archive.getByRole("button", { name: "Remove" }).first().click();
  archive = settingsDialog.locator("details[open]");
  await expect(archive.locator("li")).toHaveCount(2);
  await archive.getByRole("button", { name: "Remove" }).first().click();
  archive = settingsDialog.locator("details[open]");
  await expect(archive.locator("li")).toHaveCount(1);
  await expect(archive.getByRole("button", { name: "Remove" })).toBeDisabled();

  await archive.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(settingsDialog.getByText(/Archive \(/)).toHaveCount(0);
  await expect(settingsDialog.getByText("Research (2)")).toBeVisible();
});

test("persists saved groups and tab-action visibility while clearing closed tabs on reload", async ({
  page,
}) => {
  await installMockTauri(page, ["/alpha", "/beta"]);
  await page.goto("/");

  let primary = page.locator('[data-pane="primary"]');
  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Save Tab Group..." }).click();
  const saveDialog = page.getByRole("dialog", { name: "Save Tab Group" });
  await saveDialog.getByLabel("Group name").fill("Reload Work");
  await saveDialog.getByRole("button", { name: "Save group", exact: true }).click();

  await page.keyboard.press("Control+w");
  await expect(primary.locator(".file-list-tab")).toHaveCount(1);
  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();
  let settingsDialog = page.locator(".settings-dialog");
  await expect(settingsDialog.getByText("1 tab(s) retained for this session.")).toBeVisible();
  await settingsDialog
    .getByRole("checkbox", { name: "Show Tab actions button in each tab bar" })
    .uncheck();
  await settingsDialog.getByRole("button", { name: "Close settings" }).click();

  await page.reload();
  primary = page.locator('[data-pane="primary"]');
  await expect(primary.locator(".file-list-tab")).toHaveCount(1);
  await expect(
    primary.getByRole("button", { name: "Primary tab actions" }),
  ).toHaveCount(0);

  await primary
    .getByRole("button", { name: "New primary tab" })
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();
  settingsDialog = page.locator(".settings-dialog");
  await expect(settingsDialog.getByText("Reload Work (2)")).toBeVisible();
  await expect(settingsDialog.getByText("0 tab(s) retained for this session.")).toBeVisible();
});
