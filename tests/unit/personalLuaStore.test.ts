import { afterEach, describe, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("../../src/mainview/state/fileListStore", () => ({
  fileListStore: { selectedIndices: [] },
}));
vi.mock("../../src/mainview/state/paneStore", () => ({
  paneStore: {
    state: { focusedPane: "primary", orientation: "single" },
    getSecondaryController: () => ({ state: { selectedIndices: [] } }),
  },
}));

import { personalLuaStore } from "../../src/mainview/state/personalLuaStore";
import { commandRegistry } from "../../src/mainview/state/commandRegistry";

function setTauriRuntime(enabled: boolean) {
  if (enabled) {
    Object.assign(window, { __TAURI_INTERNALS__: {} });
  } else {
    delete (window as Window & { __TAURI_INTERNALS__?: unknown })
      .__TAURI_INTERNALS__;
  }
}

afterEach(async () => {
  setTauriRuntime(true);
  invoke
    .mockResolvedValueOnce({ enabled: false, loaded: false, commandCount: 0 })
    .mockResolvedValueOnce([]);
  await personalLuaStore.initialize();
  invoke.mockReset();
  setTauriRuntime(false);
});

describe("personal Lua store", () => {
  it("contains failed desktop initialization without an unhandled rejection", async () => {
    setTauriRuntime(true);
    invoke.mockRejectedValue(new Error("unavailable"));

    await expect(personalLuaStore.initialize()).resolves.toBeUndefined();

    expect(personalLuaStore.status()).toEqual({
      enabled: false,
      loaded: false,
      commandCount: 0,
      requestedCapabilities: [],
      approvedCapabilities: [],
      approvalRequired: false,
    });
    expect(personalLuaStore.error()).toBe("Personal Lua is unavailable.");
  });

  it("exposes loaded commands for the toolbar editor and shared registry", async () => {
    setTauriRuntime(true);
    invoke
      .mockResolvedValueOnce({ enabled: true, loaded: true, commandCount: 1 })
      .mockResolvedValueOnce([
        {
          id: "personal.hello",
          label: "Hello",
          category: "Personal",
          icon: null,
          hasVisiblePredicate: false,
          hasEnabledPredicate: false,
        },
      ]);

    await personalLuaStore.initialize();

    expect(personalLuaStore.commands()).toEqual([
      {
        id: "personal.hello",
        label: "Hello",
        category: "Personal",
        icon: null,
        hasVisiblePredicate: false,
        hasEnabledPredicate: false,
      },
    ]);
    expect(commandRegistry.get("personal.hello")?.label).toBe("Hello");
  });

  it("fails closed until a predicate snapshot resolves", async () => {
    setTauriRuntime(true);
    let resolvePredicates: (states: unknown) => void;
    const predicates = new Promise<unknown>((resolve) => {
      resolvePredicates = resolve;
    });
    invoke
      .mockResolvedValueOnce({ enabled: true, loaded: true, commandCount: 1 })
      .mockResolvedValueOnce([
        {
          id: "personal.selected",
          label: "Selected",
          category: "Personal",
          icon: null,
          hasVisiblePredicate: true,
          hasEnabledPredicate: true,
        },
      ])
      .mockResolvedValueOnce(predicates);

    await personalLuaStore.initialize();

    expect(commandRegistry.get("personal.selected")?.when?.()).toBe(false);
    resolvePredicates!([
      { id: "personal.selected", visible: true, enabled: true },
    ]);
    await vi.waitFor(() => {
      expect(commandRegistry.get("personal.selected")?.when?.()).toBe(true);
    });
  });

  it("removes stale commands after a health refresh", async () => {
    setTauriRuntime(true);
    invoke
      .mockResolvedValueOnce({ enabled: true, loaded: true, commandCount: 1 })
      .mockResolvedValueOnce([
        {
          id: "personal.health",
          label: "Health",
          category: "Personal",
          icon: null,
          hasVisiblePredicate: false,
          hasEnabledPredicate: false,
        },
      ]);
    await personalLuaStore.initialize();

    invoke.mockResolvedValueOnce({ enabled: true, loaded: false, commandCount: 0 });
    await personalLuaStore.refreshHealth();

    expect(commandRegistry.get("personal.health")).toBeUndefined();
    expect(personalLuaStore.status().loaded).toBe(false);
  });

  it("reloads enabled personal Lua and refreshes registered commands", async () => {
    setTauriRuntime(true);
    invoke
      .mockResolvedValueOnce({ enabled: true, loaded: true, commandCount: 1 })
      .mockResolvedValueOnce([
        {
          id: "personal.before-reload",
          label: "Before reload",
          category: null,
          icon: null,
          hasVisiblePredicate: false,
          hasEnabledPredicate: false,
        },
      ]);
    await personalLuaStore.initialize();

    invoke
      .mockResolvedValueOnce({ enabled: true, loaded: true, commandCount: 1 })
      .mockResolvedValueOnce([
        {
          id: "personal.after-reload",
          label: "After reload",
          category: null,
          icon: null,
          hasVisiblePredicate: false,
          hasEnabledPredicate: false,
        },
      ]);
    await personalLuaStore.reload();

    expect(commandRegistry.get("personal.before-reload")).toBeUndefined();
    expect(commandRegistry.get("personal.after-reload")?.label).toBe("After reload");
  });

  it("approves and revokes the Rust-owned personal capability set", async () => {
    setTauriRuntime(true);
    const approved = {
      enabled: false,
      loaded: false,
      commandCount: 0,
      requestedCapabilities: ["commandsRegister", "processRun"],
      approvedCapabilities: ["commandsRegister", "processRun"],
      approvalRequired: false,
    };
    invoke.mockResolvedValueOnce(approved);
    await personalLuaStore.approveCapabilities();
    expect(invoke).toHaveBeenCalledWith("approve_personal_lua_capabilities");
    expect(personalLuaStore.status()).toEqual(approved);

    invoke.mockResolvedValueOnce({
      ...approved,
      approvedCapabilities: [],
      approvalRequired: true,
    });
    await personalLuaStore.revokeCapabilities();
    expect(invoke).toHaveBeenLastCalledWith("revoke_personal_lua_capabilities");
    expect(personalLuaStore.status().approvalRequired).toBe(true);
  });
});