import { describe, expect, it, vi } from "vitest";
import type { ActionContext } from "../../src/mainview/utils/actionProviderTypes";
import { createDefaultContextMenuSettings } from "../../src/mainview/utils/settingsStoreHelpers";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import {
  gnomeGioProvider,
  invokeGnomeGioAction,
  isGnomeGioProviderEnabled,
} from "../../src/mainview/utils/gnomeGioProvider";

const context: ActionContext = {
  selectedPaths: ["/tmp/example.txt"],
  containingDirectory: "/tmp",
  selectionKind: "files",
  contentTypes: ["text/plain"],
  surface: "context-menu",
  screenPosition: { x: 1, y: 1 },
  modifiers: { alt: false, control: false, meta: false, shift: false },
};

function enableTauriRuntime() {
  Object.assign(window, { __TAURI_INTERNALS__: {} });
}

describe("gnomeGioProvider", () => {
  it("creates a token-bound Open With submenu", async () => {
    enableTauriRuntime();
    invoke.mockResolvedValueOnce({ available: true, message: null });
    invoke.mockResolvedValueOnce({
      actions: [
        {
          providerId: "gnome-gio",
          title: "Text Editor",
          enabled: true,
          invocationToken: "token-1",
        },
      ],
    });

    await expect(
      gnomeGioProvider.getActions(context, new AbortController().signal),
    ).resolves.toMatchObject([
      {
        kind: "submenu",
        title: "Open With",
        children: [{ title: "Text Editor", invocationToken: "token-1" }],
      },
    ]);
  });

  it("honors the profile provider setting", () => {
    const settings = createDefaultContextMenuSettings();
    expect(isGnomeGioProviderEnabled(settings)).toBe(true);
    settings.providerPresentations["gnome-gio"] = "hidden";
    expect(isGnomeGioProviderEnabled(settings)).toBe(false);
  });

  it("invokes only a token-bearing GIO descriptor", async () => {
    enableTauriRuntime();
    invoke.mockResolvedValueOnce({ outcome: "invoked", message: null });
    const action = {
      id: "gnome-gio.item.token-1",
      providerId: "gnome-gio",
      title: "Text Editor",
      kind: "command" as const,
      enabled: true,
      pinEligible: false,
      rankEligible: false,
      invocationToken: "token-1",
    };
    await expect(
      invokeGnomeGioAction(action, context.selectedPaths),
    ).resolves.toMatchObject({
      outcome: "invoked",
    });
    expect(invoke).toHaveBeenCalledWith("invoke_gnome_gio_action", {
      invocationToken: "token-1",
      paths: ["/tmp/example.txt"],
    });
  });
});
