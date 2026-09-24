import { createEffect, createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type {
  PersonalLuaCommandDescriptor,
  PersonalLuaPredicateContext,
  PersonalLuaPredicateState,
  PersonalLuaStatus,
} from "../../types/tauri.types";
import { isTauriRuntime } from "../utils/tauri";
import { commandRegistry } from "./commandRegistry";
import { runLuaCommand } from "../utils/luaCommandInvocations";
import { createLuaPredicateContext } from "../utils/luaPredicateContext";

const EMPTY_STATUS: PersonalLuaStatus = {
  enabled: false,
  loaded: false,
  commandCount: 0,
  requestedCapabilities: [],
  approvedCapabilities: [],
  approvalRequired: false,
};

const [status, setStatus] = createSignal<PersonalLuaStatus>(EMPTY_STATUS);
const [error, setError] = createSignal<string | null>(null);
const [commands, setCommands] = createSignal<PersonalLuaCommandDescriptor[]>([]);
const [predicateStates, setPredicateStates] = createSignal<Record<string, PersonalLuaPredicateState>>({});
const registeredCommandIds = new Set<string>();
let predicateRevision = 0;

function needsPredicate(command: PersonalLuaCommandDescriptor): boolean {
  return command.hasVisiblePredicate || command.hasEnabledPredicate;
}

function predicateContext(): PersonalLuaPredicateContext {
  return createLuaPredicateContext(predicateRevision + 1);
}

function unregisterCommands(): void {
  for (const id of registeredCommandIds) commandRegistry.unregister(id);
  registeredCommandIds.clear();
  setCommands([]);
  setPredicateStates({});
}

async function syncCommands(): Promise<void> {
  if (!isTauriRuntime()) {
    unregisterCommands();
    return;
  }
  const descriptors = await invoke<PersonalLuaCommandDescriptor[]>(
    "list_personal_lua_commands",
  );
  setCommands(descriptors);
  const nextIds = new Set(descriptors.map((descriptor) => descriptor.id));
  for (const id of registeredCommandIds) {
    if (!nextIds.has(id)) commandRegistry.unregister(id);
  }
  registeredCommandIds.clear();
  for (const descriptor of descriptors) {
    registeredCommandIds.add(descriptor.id);
    commandRegistry.register({
      id: descriptor.id,
      label: descriptor.label,
      category: descriptor.category ?? "Personal",
      when: () => {
        if (!needsPredicate(descriptor)) return true;
        const state = predicateStates()[descriptor.id];
        return state?.visible === true && state.enabled === true;
      },
      handler: (invocation) => {
        void runLuaCommand(
          "invoke_personal_lua_command",
          {
            contributionId: descriptor.id,
            context: createLuaPredicateContext(predicateRevision + 1, invocation),
          },
          descriptor.label,
        ).catch(() => setError("Personal Lua command could not run."));
      },
    });
  }
}

async function refreshPredicates(context = predicateContext()): Promise<void> {
  const predicateCommands = commands().filter(needsPredicate);
  if (!isTauriRuntime() || !status().loaded || predicateCommands.length === 0) {
    return;
  }
  const revision = ++predicateRevision;
  context.revision = revision;
  setPredicateStates(Object.fromEntries(predicateCommands.map((command) => [command.id, {
    id: command.id,
    visible: false,
    enabled: false,
  }])));
  try {
    const states = await invoke<PersonalLuaPredicateState[]>(
      "evaluate_personal_lua_command_predicates",
      { context, contributionIds: predicateCommands.map((command) => command.id) },
    );
    if (revision === predicateRevision) {
      setPredicateStates(Object.fromEntries(states.map((state) => [state.id, state])));
    }
  } catch {
    if (revision === predicateRevision) {
      setError("Personal Lua predicates are unavailable.");
    }
  }
}

createEffect(() => {
  const loaded = status().loaded;
  const descriptors = commands();
  if (!isTauriRuntime() || !loaded || descriptors.length === 0) return;
  void refreshPredicates(predicateContext());
});

export const personalLuaStore = {
  status,
  error,
  commands,
  predicateStates,

  async initialize(): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const nextStatus = await invoke<PersonalLuaStatus>(
        "get_personal_lua_status",
      );
      setStatus(nextStatus);
      await syncCommands();
      setError(null);
    } catch {
      unregisterCommands();
      setStatus(EMPTY_STATUS);
      setError("Personal Lua is unavailable.");
    }
  },

  async setEnabled(enabled: boolean): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const nextStatus = await invoke<PersonalLuaStatus>(
        "set_personal_lua_enabled",
        {
          enabled,
        },
      );
      setStatus(nextStatus);
      await syncCommands();
      setError(null);
    } catch (error) {
      setError("Personal Lua could not be updated.");
      throw error;
    }
  },

  async reload(): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const nextStatus = await invoke<PersonalLuaStatus>("reload_personal_lua");
      setStatus(nextStatus);
      await syncCommands();
      setError(null);
    } catch (error) {
      setError("Personal Lua could not be reloaded.");
      throw error;
    }
  },

  async approveCapabilities(): Promise<void> {
    const nextStatus = await invoke<PersonalLuaStatus>(
      "approve_personal_lua_capabilities",
    );
    setStatus(nextStatus);
  },

  async revokeCapabilities(): Promise<void> {
    const nextStatus = await invoke<PersonalLuaStatus>(
      "revoke_personal_lua_capabilities",
    );
    setStatus(nextStatus);
    unregisterCommands();
  },

  async refreshCommands(): Promise<void> {
    await syncCommands();
  },

  async refreshHealth(): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const nextStatus = await invoke<PersonalLuaStatus>(
        "refresh_personal_lua_health",
      );
      setStatus(nextStatus);
      if (nextStatus.loaded) await syncCommands();
      else unregisterCommands();
    } catch {
      setError("Personal Lua health is unavailable.");
    }
  },

  /** Inline-editor read; does not load or affect the live generation. */
  async readScript(): Promise<string> {
    if (!isTauriRuntime()) return "";
    return invoke<string>("read_personal_lua_script");
  },

  /** Inline-editor save; caller still uses reload()/setEnabled() to apply it. */
  async writeScript(script: string): Promise<void> {
    if (!isTauriRuntime()) return;
    await invoke("write_personal_lua_script", { script });
  },

  async readToolbarAction(itemId: string): Promise<string> {
    if (!isTauriRuntime()) return "";
    return invoke<string>("read_toolbar_lua_action", { itemId });
  },

  async writeToolbarAction(itemId: string, script: string): Promise<void> {
    if (!isTauriRuntime()) return;
    await invoke("write_toolbar_lua_action", { itemId, script });
  },
};