import { describe, expect, it, vi } from "vitest";
import type { ActionContext } from "../../src/mainview/utils/actionProviderTypes";
import { createDefaultContextMenuSettings } from "../../src/mainview/utils/settingsStoreHelpers";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import {
  invokeKdeServiceAction,
  isKdeServiceProviderEnabled,
  kdeServiceProvider,
} from "../../src/mainview/utils/kdeServiceProvider";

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

describe("kdeServiceProvider", () => {
  it("creates a token-bound KDE Services submenu", async () => {
    enableTauriRuntime();
    invoke.mockResolvedValueOnce({ available: true, message: null });
    invoke.mockResolvedValueOnce({
      actions: [
        {
          providerId: "kde-services",
          title: "Open in Ghostty",
          enabled: true,
          invocationToken: "token-1",
        },
      ],
    });

    await expect(
      kdeServiceProvider.getActions(context, new AbortController().signal),
    ).resolves.toMatchObject([
      {
        kind: "submenu",
        title: "KDE Services",
        children: [{ title: "Open in Ghostty", invocationToken: "token-1" }],
      },
    ]);
  });

  it("honors the profile provider setting", () => {
    const settings = createDefaultContextMenuSettings();
    expect(isKdeServiceProviderEnabled(settings)).toBe(true);
    settings.providerPresentations["kde-services"] = "hidden";
    expect(isKdeServiceProviderEnabled(settings)).toBe(false);
  });

  it("invokes only a token-bearing KDE descriptor", async () => {
    enableTauriRuntime();
    invoke.mockResolvedValueOnce({ outcome: "invoked", message: null });
    const action = {
      id: "kde-services.item.token-1",
      providerId: "kde-services",
      title: "Open in Ghostty",
      kind: "command" as const,
      enabled: true,
      pinEligible: false,
      rankEligible: false,
      invocationToken: "token-1",
    };
    await expect(
      invokeKdeServiceAction(action, context.selectedPaths),
    ).resolves.toMatchObject({ outcome: "invoked" });
    expect(invoke).toHaveBeenCalledWith("invoke_kde_service_action", {
      invocationToken: "token-1",
      paths: ["/tmp/example.txt"],
    });
  });
});
