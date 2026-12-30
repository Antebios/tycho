const TOOLBAR_LUA_COMMAND_PREFIX = "personal.toolbar.";
const IDENTIFIER_PATTERN = /^[A-Za-z0-9._-]+$/;
const MAX_IDENTIFIER_LENGTH = 128;

export function toolbarLuaCommandId(itemId: string): string | null {
  const commandId = `${TOOLBAR_LUA_COMMAND_PREFIX}${itemId}`;
  return IDENTIFIER_PATTERN.test(itemId) && commandId.length <= MAX_IDENTIFIER_LENGTH
    ? commandId
    : null;
}

export function isToolbarLuaCommand(itemId: string, commandId: string): boolean {
  return toolbarLuaCommandId(itemId) === commandId;
}

/** Copies and moved gestures still refer to the original managed script. */
export function toolbarLuaItemId(commandId: string): string | null {
  const id = commandId.slice(TOOLBAR_LUA_COMMAND_PREFIX.length);
  return isToolbarLuaCommand(id, commandId) ? id : null;
}