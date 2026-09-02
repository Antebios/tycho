import { expect, test, type Page } from "@playwright/test";

async function installRegistryMock(page: Page) {
  await page.addInitScript(() => {
    const calls: { command: string; args: unknown }[] = [];
    const extension = {
      id: "acme.oceanic-1.2.3",
      namespace: "acme",
      name: "oceanic",
      version: "1.2.3",
      displayName: "Oceanic Theme",
      location: "/extensions/acme.oceanic-1.2.3",
      hasMain: false,
      contributes: {
        themes: [],
        iconThemes: [],
        productIconThemes: [],
      },
    };
    let installed = false;

    const invoke = async (command: string, args?: unknown) => {
      calls.push({ command, args });
      if (command === "list_extensions") {
        return installed ? [extension] : [];
      }
      if (command === "search_open_vsx") {
        return {
          extensions: [
            {
              namespace: "acme",
              name: "oceanic",
              version: "1.2.3",
              category: "Themes",
              displayName: "Oceanic Theme",
              description: "A deterministic registry fixture.",
              license: "MIT",
              downloadCount: 42,
            },
          ],
          total: 1,
        };
      }
      if (command === "install_extension_from_open_vsx") {
        installed = true;
        return extension;
      }
      throw new Error(`Unsupported invoke command: ${command}`);
    };

    (window as typeof window & { __tychoRegistryCalls: typeof calls })
      .__tychoRegistryCalls = calls;
    (window as typeof window & { __TAURI_INTERNALS__: { invoke: typeof invoke } })
      .__TAURI_INTERNALS__ = { invoke };
  });
}

async function openExtensionsSettings(page: Page) {
  await page.locator('.activity-btn[aria-label="Settings"]').click();
  await page.getByText("More settings…").click();
  const dialog = page.locator(".settings-dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByText("Extensions", { exact: true }).click();
  return dialog;
}

test.describe("Open VSX registry", () => {
  test("searches and installs through a loopback registry IPC contract", async ({
    page,
  }) => {
    await installRegistryMock(page);
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    const dialog = await openExtensionsSettings(page);
    await dialog.getByRole("checkbox", { name: "Enable extension browsing" }).check();

    const registryOrigin = dialog.getByRole("textbox", { name: "Registry origin" });
    await registryOrigin.fill("http://127.0.0.1:4321");
    await registryOrigin.blur();
    await dialog
      .getByRole("searchbox", { name: "Search extensions" })
      .fill("oceanic");
    await dialog.getByRole("button", { name: "Search", exact: true }).click();

    await expect(dialog.getByText("Oceanic Theme · acme · Themes · MIT · 42 downloads")).toBeVisible();
    await dialog.getByRole("button", { name: "Install", exact: true }).click();
    await expect(dialog.getByText("Oceanic Theme", { exact: true })).toBeVisible();

    const calls = await page.evaluate(() =>
      (window as typeof window & {
        __tychoRegistryCalls: { command: string; args: Record<string, unknown> }[];
      }).__tychoRegistryCalls,
    );
    expect(calls).toContainEqual({
      command: "search_open_vsx",
      args: {
        registryUrl: "http://127.0.0.1:4321",
        query: "oceanic",
        category: "Themes",
      },
    });
    expect(calls).toContainEqual({
      command: "install_extension_from_open_vsx",
      args: {
        registryUrl: "http://127.0.0.1:4321",
        namespace: "acme",
        name: "oceanic",
        version: "1.2.3",
      },
    });
  });
});