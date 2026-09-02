import { test, expect, type Page } from "@playwright/test";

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
    const invoke = async (command: string) => {
      if (command === "terminal_spawn") {
        terminalNumber += 1;
        return `terminal-${terminalNumber}`;
      }
      if (command === "terminal_snapshot") {
        return { output: [], exited: false };
      }
      if (
        command === "terminal_close" ||
        command === "terminal_resize" ||
        command === "terminal_write"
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

    // The bottom dock defaults to the Tasks (terminal) module, already
    // visible without any extra navigation.
    await expect(page.getByText("Terminal is only available in the desktop app.")).toBeVisible();
  });

  test("closes the Terminal panel after closing its final tab by default", async ({
    page,
  }) => {
    await installTerminalMock(page);
    await page.goto("/");

    await expect(page.getByRole("button", { name: "Close Terminal 1" })).toBeVisible();
    await page.getByRole("button", { name: "Close Terminal 1" }).click();

    await expect(page.locator(".grid-bottom")).toHaveClass(/is-closed/);
  });

  test("keeps an empty Terminal panel open when automatic close is disabled", async ({
    page,
  }) => {
    await installTerminalMock(page);
    await page.goto("/");

    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const settingsDialog = page.locator(".settings-dialog");
    await settingsDialog.getByRole("button", { name: "Terminal" }).click();
    await settingsDialog
      .getByRole("checkbox", {
        name: "Close Terminal panel when the last tab closes",
      })
      .uncheck();
    await settingsDialog.getByRole("button", { name: "Close settings" }).click();

    await expect(page.getByRole("button", { name: "Close Terminal 1" })).toBeVisible();
    await page.getByRole("button", { name: "Close Terminal 1" }).click();

    await expect(page.locator(".grid-bottom")).not.toHaveClass(/is-closed/);
    await expect(page.getByText("No terminal sessions. Click \"+\" to start one.")).toBeVisible();
  });
});
