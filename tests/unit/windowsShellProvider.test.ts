import { describe, expect, it, vi } from "vitest";
import type { ActionContext } from "../../src/mainview/utils/actionProviderTypes";
import type { ActionDescriptor } from "../../src/mainview/utils/actionProviderTypes";
import { createDefaultContextMenuSettings } from "../../src/mainview/utils/settingsStoreHelpers";
import { resolveProviderPresentation } from "../../src/mainview/utils/actionProviderTypes";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import {
  WINDOWS_SHELL_MENU_ACTION_ID,
  createWindowsShellTrace,
  getWindowsShellNativeMenuAction,
  getWindowsNativeTychoActions,
  isWindowsShellProviderEnabled,
  isWindowsNativeMenuEnabled,
  invokeWindowsShellMenu,
  invokeWindowsShellMenuAction,
  windowsShellProvider,
} from "../../src/mainview/utils/windowsShellProvider";

const context: ActionContext = {
  selectedPaths: ["C:\\example.txt"],
  containingDirectory: "C:\\",
  selectionKind: "files",
  contentTypes: ["text/plain"],
  surface: "context-menu",
  screenPosition: { x: 10.2, y: 20.8 },
  modifiers: { alt: false, control: false, meta: false, shift: true },
};

function setTauriRuntime(enabled: boolean) {
  if (enabled) {
    Object.assign(window, { __TAURI_INTERNALS__: {} });
  } else {
    delete (window as Window & { __TAURI_INTERNALS__?: unknown })
      .__TAURI_INTERNALS__;
  }
}

describe("windowsShellProvider", () => {
  it("keeps path-free tracing disabled unless a development session opts in", () => {
    if (
      typeof localStorage !== "undefined" &&
      typeof localStorage.removeItem === "function"
    ) {
      localStorage.removeItem("tycho.windowsShellTrace");
    }
    expect(
      createWindowsShellTrace(
        { shift: true, pointerDownShift: true, clickShift: false },
        1,
        "context-menu",
      ),
    ).toBeNull();
  });

  it("honors source and presentation preferences", () => {
    const settings = createDefaultContextMenuSettings();

    expect(isWindowsShellProviderEnabled(settings)).toBe(true);

    settings.providerSources["windows-shell"] = false;
    expect(isWindowsShellProviderEnabled(settings)).toBe(false);

    settings.providerSources["windows-shell"] = true;
    settings.providerPresentations["windows-shell"] = "hidden";
    expect(isWindowsShellProviderEnabled(settings)).toBe(false);

    settings.providerPresentations["windows-shell"] = "native";
    expect(isWindowsShellProviderEnabled(settings)).toBe(true);
  });

  it("uses the Windows provider as the first popup only in Native experience", () => {
    const settings = createDefaultContextMenuSettings();
    expect(isWindowsNativeMenuEnabled(settings)).toBe(false);

    settings.experience = "native";
    expect(isWindowsNativeMenuEnabled(settings)).toBe(true);

    settings.providerPresentations["windows-shell"] = "hidden";
    expect(isWindowsNativeMenuEnabled(settings)).toBe(false);
  });

  it("passes only enabled helper-supported Tycho actions into native menus", () => {
    const actions: ActionDescriptor[] = [
      {
        id: "tycho.copy",
        providerId: "tycho",
        title: "Copy",
        kind: "command",
        enabled: true,
        pinEligible: false,
        rankEligible: false,
      },
      {
        id: "tycho.rename",
        providerId: "tycho",
        title: "Rename",
        kind: "command",
        enabled: false,
        pinEligible: false,
        rankEligible: false,
      },
      {
        id: "tycho.add-to-quick-access",
        providerId: "tycho",
        title: "Add to Quick Access",
        kind: "command",
        enabled: true,
        pinEligible: false,
        rankEligible: false,
      },
      {
        id: "tycho.open-with",
        providerId: "tycho",
        title: "Open With...",
        kind: "command",
        enabled: true,
        pinEligible: false,
        rankEligible: false,
      },
    ];

    expect(getWindowsNativeTychoActions(actions).map((action) => action.id)).toEqual([
      "tycho.copy",
      "tycho.add-to-quick-access",
    ]);
  });

  it("uses inline translation except when Native experience explicitly selects the native fallback", () => {
    expect(
      resolveProviderPresentation({
        experience: "tycho-rendered",
        override: "inherit",
        capability: windowsShellProvider.capability,
      }),
    ).toBe("inline");
    expect(
      resolveProviderPresentation({
        experience: "hybrid",
        override: "inherit",
        capability: windowsShellProvider.capability,
      }),
    ).toBe("inline");
    expect(
      resolveProviderPresentation({
        experience: "native",
        override: "inherit",
        capability: windowsShellProvider.capability,
      }),
    ).toBe("native");
  });

  it("does not probe from web mode", async () => {
    setTauriRuntime(false);
    await expect(
      windowsShellProvider.getActions(context, new AbortController().signal),
    ).resolves.toEqual([]);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("adds tokenized translated actions before the opaque system fallback", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValueOnce({ available: true, message: null });
    invoke.mockResolvedValueOnce({
      items: [
        {
          title: "Open",
          enabled: true,
          checked: false,
          invocationToken: "token-1",
        },
        { title: "Unavailable", enabled: false, checked: false },
      ],
      requiresNativeFallback: true,
    });

    const actions = await windowsShellProvider.getActions(
      context,
      new AbortController().signal,
    );
    expect(actions).toMatchObject([
      {
        providerId: "windows-shell",
        kind: "command",
        title: "Open",
        enabled: true,
        invocationToken: "token-1",
      },
      {
        providerId: "windows-shell",
        kind: "command",
        title: "Unavailable",
        enabled: false,
      },
      { id: WINDOWS_SHELL_MENU_ACTION_ID, kind: "nativeMenu" },
    ]);
    expect(invoke).toHaveBeenCalledWith("get_windows_shell_provider_status");
    expect(invoke).toHaveBeenCalledWith("describe_windows_shell_menu", {
      paths: ["C:\\example.txt"],
      extended: true,
    });
  });

  it("keeps the opaque fallback when descriptor translation fails", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValueOnce({ available: true, message: null });
    invoke.mockRejectedValueOnce(new Error("descriptor unavailable"));

    await expect(
      windowsShellProvider.getActions(context, new AbortController().signal),
    ).resolves.toMatchObject([{ id: WINDOWS_SHELL_MENU_ACTION_ID, kind: "nativeMenu" }]);
  });

  it("uses a status-only native action without creating a descriptor session", async () => {
    setTauriRuntime(true);
    invoke.mockClear();
    invoke.mockResolvedValueOnce({ available: true, message: null });

    await expect(
      getWindowsShellNativeMenuAction(context, new AbortController().signal),
    ).resolves.toMatchObject({ id: WINDOWS_SHELL_MENU_ACTION_ID, kind: "nativeMenu" });
    expect(invoke).toHaveBeenCalledOnce();
  });

  it("does not append a menu for a structured unavailable status", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValueOnce({
      available: false,
      message: "Windows Shell actions are temporarily unavailable.",
      diagnostic: {
        code: "circuitOpen",
        message: "Windows Shell actions are temporarily unavailable.",
      },
    });

    await expect(
      windowsShellProvider.getActions(context, new AbortController().signal),
    ).resolves.toEqual([]);
  });

  it("invokes the native menu only for its explicit descriptor", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValueOnce({ outcome: "cancelled", message: null });
    const action: ActionDescriptor = {
      id: WINDOWS_SHELL_MENU_ACTION_ID,
      providerId: "windows-shell",
      title: "System actions...",
      kind: "nativeMenu",
      enabled: true,
      pinEligible: false,
      rankEligible: false,
    };

    await expect(invokeWindowsShellMenu(action, context)).resolves.toEqual({
      outcome: "cancelled",
      message: null,
    });
    expect(invoke).toHaveBeenCalledWith("show_windows_shell_menu", {
      paths: ["C:\\example.txt"],
      x: 10,
      y: 21,
      extended: true,
      traceId: undefined,
    });
  });

  it("forwards only an explicit Tycho command list to the native menu", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValueOnce({
      outcome: "tychoCommand",
      message: null,
      tychoCommandId: "tycho.open",
    });
    const action: ActionDescriptor = {
      id: WINDOWS_SHELL_MENU_ACTION_ID,
      providerId: "windows-shell",
      title: "System actions...",
      kind: "nativeMenu",
      enabled: true,
      pinEligible: false,
      rankEligible: false,
    };

    await expect(
      invokeWindowsShellMenu(action, context, null, ["tycho.open"]),
    ).resolves.toMatchObject({
      outcome: "tychoCommand",
      tychoCommandId: "tycho.open",
    });
    expect(invoke).toHaveBeenCalledWith("show_windows_shell_menu", {
      paths: ["C:\\example.txt"],
      x: 10,
      y: 21,
      extended: true,
      traceId: undefined,
      tychoCommands: ["tycho.open"],
    });
  });

  it("invokes translated actions with an opaque token and current selection", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValueOnce({ outcome: "invoked", message: null });
    const action: ActionDescriptor = {
      id: "windows-shell.item.token-1",
      providerId: "windows-shell",
      title: "Open",
      kind: "command",
      enabled: true,
      pinEligible: false,
      rankEligible: false,
      invocationToken: "token-1",
    };

    await expect(invokeWindowsShellMenuAction(action, ["C:\\example.txt"])).resolves.toMatchObject({
      outcome: "invoked",
    });
    expect(invoke).toHaveBeenCalledWith("invoke_windows_shell_menu_action", {
      invocationToken: "token-1",
      paths: ["C:\\example.txt"],
      traceId: undefined,
    });
  });

  it("preserves a typed unavailable result from a stale translated action", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValueOnce({
      outcome: "unavailable",
      message: "This Windows Shell action is no longer available.",
      tychoCommandId: null,
    });
    const action: ActionDescriptor = {
      id: "windows-shell.item.token-1",
      providerId: "windows-shell",
      title: "Properties",
      kind: "command",
      enabled: true,
      pinEligible: false,
      rankEligible: false,
      invocationToken: "token-1",
    };

    await expect(invokeWindowsShellMenuAction(action, ["C:\\example.txt"])).resolves.toMatchObject({
      outcome: "unavailable",
    });
  });
});