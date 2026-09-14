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

import { packagedLuaStore } from "../../src/mainview/state/packagedLuaStore";
import { commandRegistry } from "../../src/mainview/state/commandRegistry";

const loadedPlugin = {
  id: "com.tycho.sample",
  enabled: true,
  loaded: true,
  commandCount: 1,
};

const selectedCommand = {
  id: "sample.selected",
  label: "Selected",
  category: "Plugin",
  icon: null,
  hasVisiblePredicate: true,
  hasEnabledPredicate: true,
};

function setTauriRuntime(enabled: boolean) {
  if (enabled) Object.assign(window, { __TAURI_INTERNALS__: {} });
  else
    delete (window as Window & { __TAURI_INTERNALS__?: unknown })
      .__TAURI_INTERNALS__;
}

afterEach(async () => {
  setTauriRuntime(true);
  invoke.mockResolvedValueOnce([]);
  await packagedLuaStore.initialize();
  invoke.mockReset();
  setTauriRuntime(false);
});

describe("packaged Lua store", () => {
  it("registers explicitly enabled restored package commands", async () => {
    setTauriRuntime(true);
    invoke
      .mockResolvedValueOnce([loadedPlugin])
      .mockResolvedValueOnce([selectedCommand]);

    await packagedLuaStore.initialize();

    expect(packagedLuaStore.plugins()).toEqual([loadedPlugin]);
    expect(packagedLuaStore.descriptors()[loadedPlugin.id]).toEqual([
      selectedCommand,
    ]);
    expect(commandRegistry.get(selectedCommand.id)?.label).toBe("Selected");
  });

  it("fails closed until package predicates resolve", async () => {
    setTauriRuntime(true);
    let resolvePredicates: (states: unknown) => void;
    const predicates = new Promise<unknown>((resolve) => {
      resolvePredicates = resolve;
    });
    invoke
      .mockResolvedValueOnce([loadedPlugin])
      .mockResolvedValueOnce([selectedCommand])
      .mockResolvedValueOnce(predicates);

    await packagedLuaStore.initialize();

    expect(commandRegistry.get(selectedCommand.id)?.when?.()).toBe(false);
    resolvePredicates!([
      { id: selectedCommand.id, visible: true, enabled: true },
    ]);
    await vi.waitFor(() => {
      expect(commandRegistry.get(selectedCommand.id)?.when?.()).toBe(true);
    });
  });

  it("unregisters package commands when disabled or removed", async () => {
    setTauriRuntime(true);
    invoke
      .mockResolvedValueOnce([loadedPlugin])
      .mockResolvedValueOnce([selectedCommand]);
    await packagedLuaStore.initialize();

    invoke.mockResolvedValueOnce({
      ...loadedPlugin,
      enabled: false,
      loaded: false,
      commandCount: 0,
    });
    await packagedLuaStore.setEnabled(loadedPlugin.id, false);
    expect(commandRegistry.get(selectedCommand.id)).toBeUndefined();

    invoke
      .mockResolvedValueOnce([loadedPlugin])
      .mockResolvedValueOnce([selectedCommand]);
    await packagedLuaStore.initialize();
    invoke.mockResolvedValueOnce(undefined);
    await packagedLuaStore.remove(loadedPlugin.id);
    expect(commandRegistry.get(selectedCommand.id)).toBeUndefined();
    expect(packagedLuaStore.plugins()).toEqual([]);
  });

  it("removes stale package commands after a health refresh", async () => {
    setTauriRuntime(true);
    invoke
      .mockResolvedValueOnce([loadedPlugin])
      .mockResolvedValueOnce([selectedCommand]);
    await packagedLuaStore.initialize();

    invoke.mockResolvedValueOnce([
      { ...loadedPlugin, loaded: false, commandCount: 0 },
    ]);
    await packagedLuaStore.refreshHealth();

    expect(commandRegistry.get(selectedCommand.id)).toBeUndefined();
    expect(packagedLuaStore.plugins()[0].loaded).toBe(false);
  });

  it("approves and revokes a package capability set by plugin ID", async () => {
    setTauriRuntime(true);
    const processPlugin = {
      ...loadedPlugin,
      loaded: false,
      commandCount: 0,
      requestedCapabilities: ["commandsRegister", "processRun"],
      approvedCapabilities: [],
      approvalRequired: true,
    };
    invoke.mockResolvedValueOnce([processPlugin]);
    await packagedLuaStore.initialize();

    const approved = {
      ...processPlugin,
      approvedCapabilities: processPlugin.requestedCapabilities,
      approvalRequired: false,
    };
    invoke.mockResolvedValueOnce(approved);
    await packagedLuaStore.approveCapabilities(processPlugin.id);
    expect(invoke).toHaveBeenLastCalledWith(
      "approve_packaged_lua_plugin_capabilities",
      { pluginId: processPlugin.id },
    );

    invoke.mockResolvedValueOnce(processPlugin);
    await packagedLuaStore.revokeCapabilities(processPlugin.id);
    expect(invoke).toHaveBeenLastCalledWith(
      "revoke_packaged_lua_plugin_capabilities",
      { pluginId: processPlugin.id },
    );
    expect(packagedLuaStore.plugins()[0].approvalRequired).toBe(true);
  });
});
