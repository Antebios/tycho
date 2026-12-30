import { expect, test, type Page } from "@playwright/test";

/** Alpha UX R10: developer toolbar defaults, Terminal Here, and Open in VS Code approval. */
async function installMockTauri(page: Page, vscodePath: string | null) {
  await page.addInitScript((detected) => {
    localStorage.setItem(
      "tycho:workspace-state",
      JSON.stringify({
        version: 1,
        openPaths: ["/work/project"],
        activePath: "/work/project",
        selectedPath: "/work/project",
      }),
    );
    const calls: Array<{ cmd: string; args: any }> = [];
    (window as any).__calls = calls;
    let approved = false;

    const invoke = async (cmd: string, args?: any) => {
      calls.push({ cmd, args });
      if (cmd === "read_dir_tree") {
        return { name: "root", path: args?.rootPath ?? "/", isDirectory: true, children: [] };
      }
      if (cmd === "list_directory") {
        const path = args?.path ?? "/";
        const entries =
          path === "/work/project"
            ? [{ name: "a.txt", isDirectory: false }]
            : [];
        return {
          path,
          entries: entries.map((entry) => ({
            ...entry,
            path: `${path}/${entry.name}`,
            size: 1,
            modified: 1,
            created: 1,
            accessed: 1,
            readonly: false,
          })),
        };
      }
      if (cmd === "vscode_status") return { executablePath: detected, approved };
      if (cmd === "open_in_vscode") {
        return approved
          ? { outcome: "launched" }
          : { outcome: "approvalRequired", executablePath: detected };
      }
      if (cmd === "approve_toolbar_executable") {
        approved = true;
        return null;
      }
      if (cmd === "terminal_spawn") return "terminal-1";
      if (cmd.startsWith("terminal_")) return null;
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };
    (window as any).__TAURI_INTERNALS__ = { invoke };
  }, vscodePath);
}

const toolbarIds = (page: Page) =>
  page
    .locator(".main-toolbar [data-toolbar-item-id]")
    .evaluateAll((elements) => elements.map((element) => element.getAttribute("data-toolbar-item-id")));
const calls = (page: Page, cmd: string) =>
  page.evaluate((name) => (window as any).__calls.filter((call: any) => call.cmd === name), cmd);

test("a fresh profile shows the developer toolbar; VS Code stays hidden when not installed", async ({
  page,
}) => {
  await installMockTauri(page, null);
  await page.goto("/");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(1);
  await expect.poll(() => toolbarIds(page)).toEqual([
    "command.file.newFolder",
    "command.file.newFile",
    "command.edit.copyTo",
    "command.edit.moveTo",
    "command.terminal.openHere",
    "command.edit.rename",
    "command.edit.delete",
    "command.view.swapPanes",
  ]);
  await expect(page.locator(".main-toolbar .main-toolbar-separator")).toHaveCount(4);
});

test("Open in VS Code asks for approval once, then launches in the focused folder", async ({
  page,
}) => {
  const codePath = "C:\\Users\\me\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe";
  await installMockTauri(page, codePath);
  await page.goto("/");
  const button = page.locator('.main-toolbar-btn[aria-label="Open in VS Code"]');
  const approvalDot = button.locator(".main-toolbar-btn-attention");
  await expect(button).toBeVisible();
  await expect(approvalDot).toBeVisible();
  await expect(button).toHaveAttribute("aria-description", /one-time approval/);

  await button.click();
  const dialog = page.getByRole("dialog", { name: "Allow Open in VS Code?" });
  await expect(dialog).toContainText(codePath);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect(await calls(page, "approve_toolbar_executable")).toHaveLength(0);

  await button.click();
  await dialog.getByRole("button", { name: "Allow and Open" }).click();
  await expect(dialog).toBeHidden();
  const approvals = await calls(page, "approve_toolbar_executable");
  expect(approvals).toHaveLength(1);
  expect(approvals[0].args.request).toMatchObject({
    itemId: "suggested.openInVSCode",
    executablePath: codePath,
  });
  const launches = await calls(page, "open_in_vscode");
  expect(launches.at(-1).args).toMatchObject({ path: "/work/project" });
  await expect(approvalDot).toHaveCount(0);
  await expect(button).not.toHaveAttribute("aria-description", /.+/);

  await button.click();
  await expect(dialog).toBeHidden();
  expect(await calls(page, "open_in_vscode")).toHaveLength(4);
});

test("Terminal Here opens the built-in terminal at the focused folder", async ({ page }) => {
  await installMockTauri(page, null);
  await page.goto("/");
  await page.locator('.main-toolbar-btn[aria-label="Terminal Here"]').click();
  await expect.poll(async () => (await calls(page, "terminal_spawn"))[0]?.args.cwd).toBe(
    "/work/project",
  );
  expect(await calls(page, "terminal_spawn")).toHaveLength(1);
});
