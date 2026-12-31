export interface Command {
  id: string;
  label: string;
  category: string;
  handler: (context?: CommandInvocationContext) => void;
  /** Effective shortcut label, e.g. "Mod+Shift+P"; set by the keybinding service. */
  keybinding?: string;
  /** Optional enablement predicate; a command with `when` returning false is filtered from menus/palette but can still be looked up. */
  when?: () => boolean;
  /** Optional input picker for toolbar buttons when the selection cannot run this command. */
  toolbarPicker?: () => { hint: string; run: () => void } | undefined;
  /** Main-toolbar buttons for this command are hidden, not greyed, while this returns false. */
  visible?: () => boolean;
}

export interface CommandInvocationContext {
  modifierKeys: Array<"control" | "alt" | "shift" | "meta">;
}

export function upsertCommandList(
  list: Command[],
  command: Command,
): Command[] {
  const index = list.findIndex((entry) => entry.id === command.id);
  if (index === -1) {
    return [...list, command];
  }
  const next = list.slice();
  next[index] = command;
  return next;
}

export function removeCommandFromList(
  list: Command[],
  id: string,
): Command[] {
  return list.filter((entry) => entry.id !== id);
}

export function findCommandInList(
  list: Command[],
  id: string,
): Command | undefined {
  return list.find((entry) => entry.id === id);
}

export function listEnabledCommands(list: Command[]): Command[] {
  return list.filter((entry) => (entry.when ? entry.when() : true));
}
