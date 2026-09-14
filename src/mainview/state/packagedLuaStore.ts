import { createEffect, createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type {
  PackagedLuaPluginStatus,
  PersonalLuaCommandDescriptor,
  PersonalLuaPredicateContext,
  PersonalLuaPredicateState,
} from "../../types/tauri.types";
import { isTauriRuntime } from "../utils/tauri";
import { commandRegistry } from "./commandRegistry";
import { fileListStore } from "./fileListStore";
import { paneStore } from "./paneStore";
import { runLuaCommand } from "../utils/luaCommandInvocations";

const [plugins, setPlugins] = createSignal<PackagedLuaPluginStatus[]>([]);
const [error, setError] = createSignal<string | null>(null);
const [descriptors, setDescriptors] = createSignal<
  Record<string, PersonalLuaCommandDescriptor[]>
>({});
const [predicateStates, setPredicateStates] = createSignal<
  Record<string, PersonalLuaPredicateState>
>({});
const commandsByPlugin = new Map<string, string[]>();
let predicateRevision = 0;

function needsPredicate(command: PersonalLuaCommandDescriptor): boolean {
  return command.hasVisiblePredicate || command.hasEnabledPredicate;
}

function predicateContext(): PersonalLuaPredicateContext {
  const focusedPane = paneStore.state.focusedPane;
  return {
    revision: predicateRevision + 1,
    selectionCount:
      focusedPane === "secondary"
        ? paneStore.getSecondaryController().state.selectedIndices.length
        : fileListStore.selectedIndices.length,
    focusedPane,
    splitVisible: paneStore.state.orientation !== "single",
  };
}

function unregisterCommands(pluginId: string): void {
  for (const id of commandsByPlugin.get(pluginId) ?? [])
    commandRegistry.unregister(id);
  commandsByPlugin.delete(pluginId);
  setDescriptors((current) => {
    const { [pluginId]: _, ...next } = current;
    return next;
  });
}

async function syncCommands(pluginId: string): Promise<void> {
  unregisterCommands(pluginId);
  const descriptors = await invoke<PersonalLuaCommandDescriptor[]>(
    "list_packaged_lua_plugin_commands",
    { pluginId },
  );
  setDescriptors((current) => ({ ...current, [pluginId]: descriptors }));
  commandsByPlugin.set(
    pluginId,
    descriptors.map((descriptor) => descriptor.id),
  );
  for (const descriptor of descriptors) {
    commandRegistry.register({
      id: descriptor.id,
      label: descriptor.label,
      category: descriptor.category ?? "Plugin",
      when: () => {
        if (!needsPredicate(descriptor)) return true;
        const state = predicateStates()[descriptor.id];
        return state?.visible === true && state.enabled === true;
      },
      handler: () => {
        void runLuaCommand(
          "invoke_packaged_lua_plugin_command",
          { pluginId, contributionId: descriptor.id },
          descriptor.label,
        ).catch(() => setError("Lua plugin command could not run."));
      },
    });
  }
}

async function refreshPredicates(): Promise<void> {
  const predicateCommands = Object.entries(descriptors())
    .map(([pluginId, items]) => ({
      pluginId,
      items: items.filter(needsPredicate),
    }))
    .filter(({ items }) => items.length > 0);
  if (!isTauriRuntime() || predicateCommands.length === 0) return;
  const revision = ++predicateRevision;
  setPredicateStates(
    Object.fromEntries(
      predicateCommands.flatMap(({ items }) =>
        items.map((command) => [
          command.id,
          { id: command.id, visible: false, enabled: false },
        ]),
      ),
    ),
  );
  try {
    const states = await Promise.all(
      predicateCommands.map(({ pluginId, items }) =>
        invoke<PersonalLuaPredicateState[]>(
          "evaluate_packaged_lua_plugin_command_predicates",
          {
            pluginId,
            context: { ...predicateContext(), revision },
            contributionIds: items.map((command) => command.id),
          },
        ),
      ),
    );
    if (revision === predicateRevision) {
      setPredicateStates(
        Object.fromEntries(states.flat().map((state) => [state.id, state])),
      );
    }
  } catch {
    if (revision === predicateRevision)
      setError("Lua plugin predicates are unavailable.");
  }
}

createEffect(() => {
  void descriptors();
  void paneStore.state.focusedPane;
  void paneStore.state.orientation;
  void fileListStore.selectedIndices.length;
  void paneStore.getSecondaryController().state.selectedIndices.length;
  void refreshPredicates();
});

export const packagedLuaStore = {
  plugins,
  error,
  descriptors,
  predicateStates,

  async initialize(): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const installed = await invoke<PackagedLuaPluginStatus[]>(
        "restore_enabled_packaged_lua_plugins",
      );
      setPlugins(installed);
      await Promise.all(
        installed
          .filter((plugin) => plugin.loaded)
          .map((plugin) => syncCommands(plugin.id)),
      );
      setError(null);
    } catch {
      setError("Lua plugins are unavailable.");
    }
  },

  async install(): Promise<void> {
    if (!isTauriRuntime()) return;
    const { open } = await import("@tauri-apps/plugin-dialog");
    const sourcePath = await open({
      directory: true,
      multiple: false,
      title: "Install Lua plugin folder",
    });
    if (typeof sourcePath !== "string") return;
    await invoke<string>("install_packaged_lua_plugin", { sourcePath });
    await this.initialize();
  },

  async setEnabled(pluginId: string, enabled: boolean): Promise<void> {
    const status = await invoke<PackagedLuaPluginStatus>(
      "set_packaged_lua_plugin_enabled",
      {
        pluginId,
        enabled,
      },
    );
    setPlugins((current) =>
      current.map((plugin) => (plugin.id === pluginId ? status : plugin)),
    );
    if (status.loaded) await syncCommands(pluginId);
    else unregisterCommands(pluginId);
  },

  async reload(pluginId: string): Promise<void> {
    await this.setEnabled(pluginId, true);
  },

  async approveCapabilities(pluginId: string): Promise<void> {
    const status = await invoke<PackagedLuaPluginStatus>(
      "approve_packaged_lua_plugin_capabilities",
      { pluginId },
    );
    setPlugins((current) =>
      current.map((plugin) => (plugin.id === pluginId ? status : plugin)),
    );
  },

  async revokeCapabilities(pluginId: string): Promise<void> {
    const status = await invoke<PackagedLuaPluginStatus>(
      "revoke_packaged_lua_plugin_capabilities",
      { pluginId },
    );
    setPlugins((current) =>
      current.map((plugin) => (plugin.id === pluginId ? status : plugin)),
    );
    unregisterCommands(pluginId);
  },

  async remove(pluginId: string): Promise<void> {
    await invoke("remove_packaged_lua_plugin", { pluginId });
    unregisterCommands(pluginId);
    setPlugins((current) => current.filter((plugin) => plugin.id !== pluginId));
  },

  async refreshHealth(): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const statuses = await invoke<PackagedLuaPluginStatus[]>(
        "refresh_packaged_lua_plugin_health",
      );
      const loaded = new Set(
        statuses.filter((plugin) => plugin.loaded).map((plugin) => plugin.id),
      );
      for (const pluginId of commandsByPlugin.keys()) {
        if (!loaded.has(pluginId)) unregisterCommands(pluginId);
      }
      setPlugins(statuses);
    } catch {
      setError("Lua plugin health is unavailable.");
    }
  },
};
