import { createSignal } from "solid-js";
import {
  findCommandInList,
  listEnabledCommands,
  removeCommandFromList,
  upsertCommandList,
  type Command,
  type CommandInvocationContext,
} from "../utils/commandRegistryHelpers";

const [commands, setCommands] = createSignal<Command[]>([]);

/**
 * Central registry of user-invocable commands (file operations, view
 * toggles, navigation, etc.), consumed by the menu bar, command palette,
 * main toolbar, and directory-hotlist keybindings so they never diverge
 * from a single source of truth. Register commands once at module init
 * (idempotent — re-registering the same id overwrites it).
 */
export const commandRegistry = {
  commands,

  register(command: Command): void {
    setCommands((list) => upsertCommandList(list, command));
  },

  registerAll(list: Command[]): void {
    for (const command of list) {
      commandRegistry.register(command);
    }
  },

  unregister(id: string): void {
    setCommands((list) => removeCommandFromList(list, id));
  },

  get(id: string): Command | undefined {
    return findCommandInList(commands(), id);
  },

  /** Commands available for display in menus/palette/toolbar right now (respects `when`). */
  listEnabled(): Command[] {
    return listEnabledCommands(commands());
  },

  /** Executes a command by id if it exists and is currently enabled. Returns whether it ran. */
  execute(id: string, context?: CommandInvocationContext): boolean {
    const command = commandRegistry.get(id);
    if (!command) {
      return false;
    }
    if (command.when && !command.when()) {
      return false;
    }
    command.handler(context);
    return true;
  },
};
