import { test, expect, type Page } from "@playwright/test";
import { openSettings } from "./helpers/settings";

async function installTerminalMock(
  page: Page,
  closeTerminalPanelWhenEmpty = true,
) {
  await page.addInitScript((autoClose) => {
    localStorage.setItem(
      "tycho:settings",
      JSON.stringify({ closeTerminalPanelWhenEmpty: autoClose }),
    );

    let terminalNumber = 0;
    const invoke = async (
      command: string,
      args?: { id?: string; data?: string },
    ) => {
      if (command === "terminal_spawn") {
        terminalNumber += 1;
        (window as any).__terminalSpawns = terminalNumber;
        return `terminal-${terminalNumber}`;
      }
      if (command === "terminal_write") {
        (window as any).__terminalWrites = [
          ...((window as any).__terminalWrites ?? []),
          args?.data ?? "",
        ];
        return undefined;
      }
      if (command === "terminal_snapshot") {
        return {
          output: [{ seq: 0, data: "cwd=/untrusted idle=true\r\n" }],
          exited: false,
          directory: { id: args?.id, state: "unsupported" },
        };
      }
      if (
        command === "terminal_close" ||
        command === "terminal_resize"
      ) {
        return undefined;
      }
      throw new Error(`Unsupported invoke command: ${command}`);
    };

    (window as typeof window & { __TAURI_INTERNALS__: { invoke: typeof invoke } })
      .__TAURI_INTERNALS__ = { invoke };
  }, closeTerminalPanelWhenEmpty);
}

test.describe("MVP2 Phase 3: terminal panel", () => {
  test("Tasks module shows the desktop-only fallback in the web/E2E context", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.keyboard.press("Control+Backquote");
    await expect(page.getByText("Terminal is only available in the desktop app.")).toBeVisible();
  });

  test("starts no shell until the Terminal is first shown, then Ctrl+` toggles it", async ({
    page,
  }) => {
    await installTerminalMock(page);
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await expect(page.locator(".grid-bottom")).toHaveClass(/is-closed/);
    expect(await page.evaluate(() => (window as any).__terminalSpawns ?? 0)).toBe(0);

    await page.keyboard.press("Control+Backquote");
    await expect(page.getByRole("button", { name: "Close Terminal 1" })).toBeVisible();
    expect(await page.evaluate(() => (window as any).__terminalSpawns)).toBe(1);

    await page.keyboard.press("Control+Backquote");
    await expect(page.locator(".grid-bottom")).toHaveClass(/is-closed/);
  });

  test("Ctrl+J closes the panel from the focused terminal without sending a newline", async ({ page }) => {
    await installTerminalMock(page);
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.keyboard.press("Control+j");
    await expect(page.locator(".xterm-helper-textarea")).toBeFocused();
    await page.keyboard.press("Control+j");

    await expect(page.locator(".grid-bottom")).toHaveClass(/is-closed/);
    const writes = await page.evaluate(
      () => (window as Window & { __terminalWrites?: string[] }).__terminalWrites ?? [],
    );
    expect(writes).toEqual([]);
  });

  test("a plain PTY explains why linking is disabled without writing to the shell", async ({ page }) => {
    await installTerminalMock(page);
    await page.goto("/");
    await page.keyboard.press("Control+j");
    await expect(page.locator(".xterm-helper-textarea")).toBeFocused();
    const disclosure = page.getByRole("button", { name: "Link terminal and folder tabs" });
    await disclosure.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Link tabs" })).toBeDisabled();
    await expect(page.getByText(/verify folder changes and idle status/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Unlink" })).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__terminalWrites ?? [])).toEqual([]);
    await disclosure.click();
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  });

  test("Ctrl+P opens Go to Anything instead of sending control-P to the terminal", async ({
    page,
  }) => {
    await installTerminalMock(page);
    await page.goto("/");
    await page.keyboard.press("Control+Backquote");

    const terminalInput = page.locator(".xterm-helper-textarea");
    await expect(terminalInput).toBeFocused();
    await page.keyboard.press("Control+P");

    await expect(page.locator(".command-palette")).toBeVisible();
    expect(
      await page.evaluate(() => (window as any).__terminalWrites ?? []),
    ).toEqual([]);
  });

  test("Ctrl+L in the terminal reaches the shell instead of editing the path", async ({
    page,
  }) => {
    await installTerminalMock(page);
    await page.goto("/");
    await page.keyboard.press("Control+Backquote");

    const terminalInput = page.locator(".xterm-helper-textarea");
    await expect(terminalInput).toBeFocused();
    await page.keyboard.press("Control+L");

    await expect(page.getByLabel("Edit current path")).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => (window as any).__terminalWrites ?? []))
      .toContainEqual(expect.stringContaining("\f"));
  });

  test("closes the Terminal panel after closing its final tab by default", async ({
    page,
  }) => {
    await installTerminalMock(page);
    await page.goto("/");
    await page.keyboard.press("Control+Backquote");

    await expect(page.getByRole("button", { name: "Close Terminal 1" })).toBeVisible();
    await page.getByRole("button", { name: "Close Terminal 1" }).click();

    await expect(page.locator(".grid-bottom")).toHaveClass(/is-closed/);
  });

  test("keeps an empty Terminal panel open when automatic close is disabled", async ({
    page,
  }) => {
    await installTerminalMock(page);
    await page.goto("/");

    await openSettings(page);
    const settingsDialog = page.locator(".settings-dialog");
    await settingsDialog.getByRole("button", { name: "Terminal" }).click();
    await settingsDialog
      .getByRole("checkbox", {
        name: "Close Terminal panel when the last tab closes",
      })
      .uncheck();
    await settingsDialog.getByRole("button", { name: "Close settings" }).click();

    await page.keyboard.press("Control+Backquote");
    await expect(page.getByRole("button", { name: "Close Terminal 1" })).toBeVisible();
    await page.getByRole("button", { name: "Close Terminal 1" }).click();

    await expect(page.locator(".grid-bottom")).not.toHaveClass(/is-closed/);
    await expect(page.getByText("No terminal sessions. Click \"+\" to start one.")).toBeVisible();
  });
});
