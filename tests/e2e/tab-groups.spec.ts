import { expect, test, type Page } from "@playwright/test";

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
  const saveButton = saveDialog.getByRole("button", { name: "Save", exact: true });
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
  await openDialog.getByRole("button", { name: "Open", exact: true }).click();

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
});
