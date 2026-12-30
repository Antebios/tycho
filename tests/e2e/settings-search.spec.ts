import { expect, test } from "@playwright/test";
import { openSettings } from "./helpers/settings";
import { SETTINGS_SEARCH_INDEX } from "../../src/mainview/utils/settingsSearchIndex";

/** Alpha UX R13: settings search finds individual settings. */
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".workspace-shell")).toBeVisible();
  await openSettings(page);
  await expect(page.locator(".settings-dialog")).toBeVisible();
});

test("shows profile scope and jumps between sections of the selected category", async ({ page }) => {
  const dialog = page.locator(".settings-dialog");
  await expect(dialog.locator(".settings-profile")).toContainText("Default");
  await dialog.getByRole("button", { name: "Jump to section" }).click();
  await page.getByRole("option", { name: "Pane feedback" }).click();
  await expect(dialog.getByRole("heading", { name: "Pane feedback" })).toBeInViewport();
});

test("finds a setting by keyword and reveals it in its category", async ({ page }) => {
  const dialog = page.locator(".settings-dialog");
  const search = dialog.getByRole("combobox", { name: "Search settings" });
  await search.fill("marquee");

  const results = dialog.getByRole("listbox", { name: "Matching settings" });
  await expect(results.getByRole("option")).toHaveCount(1);
  await expect(results.getByRole("option")).toContainText(
    "Start file drags from anywhere on a row",
  );
  const rail = dialog.locator(".settings-dialog-categories");
  await expect(rail.getByRole("button", { name: "File Lister" })).toBeVisible();
  await expect(rail.getByRole("button", { name: "Appearance" })).toBeHidden();

  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(rail.getByRole("button", { name: "File Lister" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const highlighted = dialog.locator(".settings-search-highlight");
  await expect(highlighted).toContainText("Start file drags from anywhere on a row");
  await expect(highlighted).toBeInViewport();
});

test("clicking a result opens another category", async ({ page }) => {
  const dialog = page.locator(".settings-dialog");
  await dialog.getByRole("combobox", { name: "Search settings" }).fill("line height");
  await dialog.getByRole("option", { name: /Line height/ }).click();
  await expect(
    dialog.locator(".settings-dialog-categories").getByRole("button", { name: "Terminal" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(dialog.locator(".settings-search-highlight")).toContainText("Line height");
});

test("every indexed setting is rendered in its category", async ({ page }) => {
  const dialog = page.locator(".settings-dialog");
  const rail = dialog.locator(".settings-dialog-categories");
  const content = dialog.locator(".settings-dialog-content");
  const categoryLabels: Record<string, string> = {
    general: "General",
    keyboard: "Keyboard",
    comparison: "Comparison",
    appearance: "Appearance",
    activityBar: "Activity Bar",
    explorer: "Explorer",
    mainToolbar: "Toolbars",
    statusBar: "Status Bar",
    fileListColumns: "File List Columns",
    fileLister: "File Lister",
    tabGroups: "Tab Groups",
    contextMenu: "Context Menu",
    terminal: "Terminal",
    fileOps: "File Operations",
    extensions: "Extensions",
    diagnostics: "Diagnostics",
  };

  for (const entry of SETTINGS_SEARCH_INDEX) {
    await rail.getByRole("button", { name: categoryLabels[entry.category], exact: true }).click();
    if (entry.id.startsWith("paneActionBar.")) await content.getByRole("tab",{name:"Pane"}).click();
    if (entry.id==="fileLister.workspaceToolbar") await content.getByRole("tab",{name:"Workspace"}).click();
    await expect(
      content.getByText(entry.label).filter({ visible: true }).first(),
      `${entry.id} should render "${entry.label}"`,
    ).toBeVisible();
  }
});
