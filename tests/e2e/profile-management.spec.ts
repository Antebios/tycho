import { test, expect, Page } from "@playwright/test";
import { openSettings } from "./helpers/settings";

/**
 * MVP2 Phase 9: Workspace Profile Management UX (§4).
 * Minimal self-contained Tauri mock — profile management is pure
 * frontend/localStorage state, so `list_directory` only needs to return a
 * stable, minimal listing.
 */
async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    const files = [
      {
        name: "notes.txt",
        path: "/notes.txt",
        isDirectory: false,
        size: 10,
        modified: 1700000000,
        created: 1690000000,
        accessed: 1710000000,
        readonly: false,
      },
    ];

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "list_directory") {
        return { path: args?.path ?? "/", entries: files };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

function profileRow(dialog: import("@playwright/test").Locator, name: string) {
  return dialog.locator(`.manage-profiles-row[data-profile-name="${name}"]`);
}

function profileSwitcherBtn(page: Page) {
  return page
    .locator(".activity-bar")
    .getByRole("button", { name: "Workspace profile switcher" });
}

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(1);
});

test("switcher starts with Default, and creating one from current state activates it", async ({
  page,
}) => {
  await expect(profileSwitcherBtn(page)).toHaveAttribute("title", "Default");

  await profileSwitcherBtn(page).click();
  await page
    .locator(".header-profile-switcher-menu-item", {
      hasText: "Manage Profiles...",
    })
    .click();

  const dialog = page.locator(".manage-profiles-dialog");
  await dialog.locator("..").click({ position: { x: 4, y: 4 } });
  await expect(dialog).toBeVisible();
  const nameInput = dialog.locator(".manage-profiles-new-input");
  await nameInput.fill("Work");
  const helpButton = dialog.getByRole("button", {
    name: "Open Manage Profiles help",
  });
  await helpButton.click();
  const manual = page.getByRole("dialog", { name: "User Manual" });
  await expect(
    manual.getByRole("heading", { name: "Profiles", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(nameInput).toHaveValue("Work");
  await expect(helpButton).toBeFocused();
  await dialog.getByRole("button", { name: "New from Current State" }).click();

  await expect(profileRow(dialog, "Work")).toContainText("Active");
  await dialog.locator(".settings-dialog-close").click();
  await expect(profileSwitcherBtn(page)).toHaveAttribute("title", "Work");
});

test("switching profiles restores each profile's main toolbar configuration", async ({
  page,
}) => {
  await profileSwitcherBtn(page).click();
  await page
    .locator(".header-profile-switcher-menu-item", {
      hasText: "Manage Profiles...",
    })
    .click();

  const profilesDialog = page.locator(".manage-profiles-dialog");
  await profilesDialog.locator(".manage-profiles-new-input").fill("Toolbar Work");
  await profilesDialog
    .getByRole("button", { name: "New from Current State" })
    .click();
  await profilesDialog.locator(".settings-dialog-close").click();

  await openSettings(page);
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("button", { name: "Toolbars" }).click();
  await settings.getByLabel("Main toolbar button display").click();
  await page.getByRole("option", { name: "Icons and labels" }).click();
  await settings.getByRole("button",{name:"Apply",exact:true}).click();
  await settings.getByLabel("Close settings").click();
  await expect(page.locator(".main-toolbar-btn-with-label")).toHaveCount(8);

  await profileSwitcherBtn(page).click();
  await page
    .locator(".header-profile-switcher-menu-item", {
      hasText: "Manage Profiles...",
    })
    .click();
  await profilesDialog.locator(".manage-profiles-new-input").fill("Toolbar Empty");
  await profilesDialog
    .getByRole("button", { name: "New Empty Profile" })
    .click();
  await profileRow(profilesDialog, "Toolbar Empty")
    .getByRole("button", { name: "Switch", exact: true })
    .click();
  await expect(page.locator(".main-toolbar-btn-with-label")).toHaveCount(0);

  await profileRow(profilesDialog, "Toolbar Work")
    .getByRole("button", { name: "Switch", exact: true })
    .click();
  await expect(page.locator(".main-toolbar-btn-with-label")).toHaveCount(8);

  await profileRow(profilesDialog, "Toolbar Empty")
    .getByRole("button", { name: "Switch", exact: true })
    .click();
  await expect(page.locator(".main-toolbar-btn-with-label")).toHaveCount(0);
});

test("comparison controls belong to the active profile and drafts are discarded on close", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  const controls = page.locator(".main-toolbar-actions");
  const choose = async (name: string) => {
    await profileSwitcherBtn(page).click();
    await page.locator(".header-profile-switcher-menu-item", { hasText: "Manage Profiles..." }).click();
    const dialog = page.locator(".manage-profiles-dialog");
    if (name === "Compare") {
      await dialog.locator(".manage-profiles-new-input").fill(name);
      await dialog.getByRole("button", { name: "New Empty Profile" }).click();
    }
    await profileRow(dialog, name).getByRole("button", { name: "Switch", exact: true }).click();
    await dialog.locator(".settings-dialog-close").click();
  };
  await openSettings(page);
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("button", { name: "Comparison", exact: true }).click();
  await settings.getByLabel("Compare controls").click();
  await page.getByRole("option", { name: "Compact group" }).click();
  await settings.getByRole("button", { name: "Apply", exact: true }).click();
  await settings.getByRole("button", { name: "Reset controls" }).click();
  await settings.getByLabel("Close settings").click();
  const quick = controls.getByRole("button", { name: "Quick Compare" });
  await expect(quick).toBeVisible();
  await choose("Compare");
  await expect(quick).toHaveCount(0);
  await choose("Default");
  await expect(quick).toBeVisible();
});

test("rename and duplicate a profile from the Manage Profiles view", async ({
  page,
}) => {
  await profileSwitcherBtn(page).click();
  await page
    .locator(".header-profile-switcher-menu-item", {
      hasText: "Manage Profiles...",
    })
    .click();

  const dialog = page.locator(".manage-profiles-dialog");
  await dialog.locator(".manage-profiles-new-input").fill("Work");
  await dialog
    .getByRole("button", { name: "New from Current State" })
    .click();

  const row = profileRow(dialog, "Work");
  await row.getByRole("button", { name: "Rename", exact: true }).click();
  await row.locator(".manage-profiles-rename-input").fill("Personal");
  await row.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    profileRow(dialog, "Personal"),
  ).toBeVisible();
  await expect(
    profileRow(dialog, "Work"),
  ).toHaveCount(0);

  const personalRow = dialog.locator(".manage-profiles-row", {
    hasText: "Personal",
  });
  await personalRow
    .getByRole("button", { name: "Duplicate", exact: true })
    .click();
  await personalRow.locator(".manage-profiles-rename-input").fill("Personal Copy");
  await personalRow.getByRole("button", { name: "Create" }).click();

  await expect(
    profileRow(dialog, "Personal Copy"),
  ).toBeVisible();
  await expect(dialog.locator(".manage-profiles-row")).toHaveCount(3);
});

test("delete requires confirmation and falls back to another profile when the active one is removed", async ({
  page,
}) => {
  await profileSwitcherBtn(page).click();
  await page
    .locator(".header-profile-switcher-menu-item", {
      hasText: "Manage Profiles...",
    })
    .click();

  const dialog = page.locator(".manage-profiles-dialog");
  await dialog.locator(".manage-profiles-new-input").fill("Work");
  await dialog
    .getByRole("button", { name: "New from Current State" })
    .click();
  await dialog.locator(".manage-profiles-new-input").fill("Backup");
  await dialog.getByRole("button", { name: "New Empty Profile" }).click();

  const workRow = profileRow(dialog, "Work");
  await workRow.getByRole("button", { name: "Delete", exact: true }).click();
  // First click only arms the confirmation — profile still present.
  await expect(workRow).toBeVisible();
  await expect(workRow.locator(".manage-profiles-confirm-text")).toBeVisible();

  await workRow.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog.locator(".manage-profiles-status")).toContainText(
    'Deleted "Work". Switched to "Backup".',
  );
  await expect(
    profileRow(dialog, "Backup"),
  ).toContainText("Active");
});

test("export downloads a JSON file and import restores it under a de-duplicated name", async ({
  page,
}) => {
  const primary = page.locator('[data-pane="primary"]');
  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Save Tab Group..." }).click();
  const saveDialog = page.getByRole("dialog", { name: "Save Tab Group" });
  await saveDialog.getByLabel("Group name").fill("Exported Work");
  await saveDialog.getByRole("button", { name: "Save group", exact: true }).click();

  await primary.getByRole("button", { name: "Primary tab actions" }).click();
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();
  const settingsDialog = page.locator(".settings-dialog");
  await settingsDialog
    .getByRole("checkbox", { name: "Show Tab actions button in each tab bar" })
    .uncheck();
  await settingsDialog.getByRole("button", { name: "Close settings" }).click();

  await profileSwitcherBtn(page).click();
  await page
    .locator(".header-profile-switcher-menu-item", {
      hasText: "Manage Profiles...",
    })
    .click();

  const dialog = page.locator(".manage-profiles-dialog");
  await dialog.locator(".manage-profiles-new-input").fill("Work");
  await dialog
    .getByRole("button", { name: "New from Current State" })
    .click();

  const row = profileRow(dialog, "Work");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    row.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  const exportPath = await download.path();
  expect(exportPath).toBeTruthy();

  const fs = await import("fs/promises");
  const exportedJson = await fs.readFile(exportPath!, "utf-8");
  const exportedProfile = JSON.parse(exportedJson);
  expect(exportedProfile.name).toBe("Work");
  expect(exportedProfile.snapshot.tabGroups).toHaveLength(1);
  expect(exportedProfile.snapshot.tabGroups[0]).toMatchObject({
    name: "Exported Work",
  });
  expect(exportedProfile.settingsSnapshot.showTabActionsButton).toBe(false);

  // Re-importing the same export (profile "Work" already exists) should
  // create a de-duplicated "Work (2)" rather than silently overwriting it.
  await page.setInputFiles(
    'input[type="file"]',
    { name: "work.tycho-profile.json", mimeType: "application/json", buffer: Buffer.from(exportedJson) },
  );
  await expect(dialog.locator(".manage-profiles-status")).toContainText(
    'Imported profile "Work (2)"',
  );
  await expect(
    profileRow(dialog, "Work (2)"),
  ).toBeVisible();

  await profileRow(dialog, "Work (2)")
    .getByRole("button", { name: "Switch", exact: true })
    .click();
  await dialog.locator(".settings-dialog-close").click();
  await expect(
    primary.getByRole("button", { name: "Primary tab actions" }),
  ).toHaveCount(0);

  await primary
    .getByRole("button", { name: "New primary tab" })
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Manage Tab Groups..." }).click();
  await expect(
    page.locator(".settings-dialog").getByText("Exported Work (1)"),
  ).toBeVisible();
});

test("quick-switch via the command palette lists and switches profiles", async ({
  page,
}) => {
  await profileSwitcherBtn(page).click();
  await page
    .locator(".header-profile-switcher-menu-item", {
      hasText: "Manage Profiles...",
    })
    .click();

  const dialog = page.locator(".manage-profiles-dialog");
  await dialog.locator(".manage-profiles-new-input").fill("Work");
  await dialog
    .getByRole("button", { name: "New from Current State" })
    .click();
  await dialog.locator(".manage-profiles-new-input").fill("Personal");
  await dialog.getByRole("button", { name: "New Empty Profile" }).click();
  await dialog.locator(".settings-dialog-close").click();

  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await expect(palette).toBeVisible();

  await palette.locator(".command-palette-input").fill(">Switch to Profile: Personal");
  await expect(
    palette.getByRole("option", { name: /Switch to Profile: Personal/ }),
  ).toBeVisible();
  await palette
    .getByRole("option", { name: /Switch to Profile: Personal/ })
    .click();

  await expect(palette).toBeHidden();
  await expect(profileSwitcherBtn(page)).toHaveAttribute("title", "Personal");
});
