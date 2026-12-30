import { invoke } from "@tauri-apps/api/core";
import type {
  WindowsShellMenuDescription,
  WindowsShellMenuResult,
  WindowsShellProviderStatus,
} from "../../types/tauri.types";
import type { ContextMenuSettings } from "./settingsStoreHelpers";
import { isTauriRuntime } from "./tauri";
import type { ActionProvider } from "./actionBroker";
import {
  resolveProviderPresentation,
  type ActionContext,
  type ActionDescriptor,
} from "./actionProviderTypes";

export const WINDOWS_SHELL_PROVIDER_ID = "windows-shell";
export const WINDOWS_SHELL_MENU_ACTION_ID = "windows-shell.system-actions";
const WINDOWS_SHELL_ITEM_ACTION_PREFIX = "windows-shell.item.";
const WINDOWS_SHELL_TRACE_STORAGE_KEY = "tycho.windowsShellTrace";
const WINDOWS_NATIVE_TYCHO_COMMAND_IDS = new Set([
  "tycho.open-in-new-tab",
  "tycho.add-to-quick-access",
  "tycho.remove-from-quick-access",
  "tycho.copy",
  "tycho.cut",
  "tycho.paste-into-folder",
  "tycho.rename",
  "tycho.delete",
]);

export interface WindowsShellTrace {
  id: string;
}

export interface WindowsShellActivation {
  shift: boolean;
  pointerDownShift: boolean;
  clickShift: boolean;
}

/**
 * Enables a path-free trace only for a local development session where the
 * operator explicitly set localStorage.tycho.windowsShellTrace to "1".
 */
export function createWindowsShellTrace(
  activation: WindowsShellActivation,
  selectionCount: number,
  surface: ActionContext["surface"],
): WindowsShellTrace | null {
  if (
    !import.meta.env.DEV ||
    typeof localStorage === "undefined" ||
    typeof localStorage.getItem !== "function" ||
    localStorage.getItem(WINDOWS_SHELL_TRACE_STORAGE_KEY) !== "1"
  ) {
    return null;
  }

  const id = crypto.randomUUID();
  console.info("[WindowsShellTrace] frontend", {
    id,
    pointerDownShift: activation.pointerDownShift,
    clickShift: activation.clickShift,
    extended: activation.shift,
    selectionCount,
    surface,
  });
  return { id };
}

const systemActionsDescriptor: ActionDescriptor = {
  id: WINDOWS_SHELL_MENU_ACTION_ID,
  providerId: WINDOWS_SHELL_PROVIDER_ID,
  title: "System actions...",
  kind: "nativeMenu",
  enabled: true,
  pinEligible: false,
  rankEligible: false,
};

function getWindowsShellStatus(
  signal: AbortSignal,
): Promise<WindowsShellProviderStatus | null> {
  if (!isTauriRuntime() || signal.aborted) return Promise.resolve(null);

  return invoke<WindowsShellProviderStatus>("get_windows_shell_provider_status")
    .then((status) => (signal.aborted || !status.available ? null : status))
    .catch(() => null);
}

function createTranslatedActions(
  description: WindowsShellMenuDescription,
): ActionDescriptor[] {
  return description.items.map((item) => ({
    id: item.invocationToken
      ? `${WINDOWS_SHELL_ITEM_ACTION_PREFIX}${item.invocationToken}`
      : `${WINDOWS_SHELL_ITEM_ACTION_PREFIX}unavailable.${item.title}`,
    providerId: WINDOWS_SHELL_PROVIDER_ID,
    title: item.title,
    kind: "command",
    enabled: item.enabled && Boolean(item.invocationToken),
    checked: item.checked,
    pinEligible: false,
    rankEligible: false,
    invocationToken: item.invocationToken,
  }));
}

/**
 * Exposes Windows Shell only as an opaque full-menu action. The helper owns
 * the command data and validates the paths again immediately before display.
 */
export const windowsShellProvider: ActionProvider = {
  // The menu remains usable while the sidecar starts, but its two protocol
  // requests routinely exceed the broker's normal in-process provider limit.
  timeoutMs: 3_000,
  // Returned action descriptors carry one-shot tokens bound to one helper
  // session, so replaying a cached response would always be stale.
  cacheTtlMs: 0,
  capability: {
    id: WINDOWS_SHELL_PROVIDER_ID,
    label: "Windows Shell",
    available: true,
    supportedPresentations: ["inline", "native"],
    defaultPresentation: "inline",
  },

  getInitialActions(context) {
    return isTauriRuntime() && context.selectedPaths.length > 0
      ? [systemActionsDescriptor]
      : [];
  },

  async getActions(context, signal) {
    if (!isTauriRuntime() || context.selectedPaths.length === 0) return [];

    const status = await getWindowsShellStatus(signal);
    if (!status) return [];

    try {
      const description = await invoke<WindowsShellMenuDescription>(
        "describe_windows_shell_menu",
        {
          paths: context.selectedPaths,
          extended: context.modifiers.shift,
        },
      );
      if (signal.aborted) return [];
      return [...createTranslatedActions(description), systemActionsDescriptor];
    } catch {
      return [systemActionsDescriptor];
    }
  },
};

/** Native presentation needs no read-only descriptor session. */
export async function getWindowsShellNativeMenuAction(
  context: ActionContext,
  signal: AbortSignal,
): Promise<ActionDescriptor | null> {
  if (context.selectedPaths.length === 0) return null;
  return (await getWindowsShellStatus(signal)) ? systemActionsDescriptor : null;
}

export function isWindowsShellProviderEnabled(
  settings: ContextMenuSettings,
): boolean {
  if (!settings.providerSources[WINDOWS_SHELL_PROVIDER_ID]) return false;

  return (
    resolveProviderPresentation({
      experience: settings.experience,
      override: settings.providerPresentations[WINDOWS_SHELL_PROVIDER_ID],
      capability: windowsShellProvider.capability,
    }) !== "hidden"
  );
}

/** Native presentation replaces the first popup only when its provider is enabled. */
export function isWindowsNativeMenuEnabled(
  settings: ContextMenuSettings,
): boolean {
  return settings.experience === "native" && isWindowsShellProviderEnabled(settings);
}

/**
 * The helper owns a small fixed command-ID range. Only enabled commands in
 * that range may be inserted into its native popup.
 */
export function getWindowsNativeTychoActions(
  actions: readonly ActionDescriptor[],
): ActionDescriptor[] {
  return actions.filter(
    (action) =>
      action.kind === "command" &&
      action.enabled &&
      WINDOWS_NATIVE_TYCHO_COMMAND_IDS.has(action.id),
  );
}

export async function invokeWindowsShellMenu(
  action: ActionDescriptor,
  context: ActionContext,
  trace: WindowsShellTrace | null = null,
  tychoCommandIds: readonly string[] = [],
): Promise<WindowsShellMenuResult | null> {
  if (
    action.id !== WINDOWS_SHELL_MENU_ACTION_ID ||
    !isTauriRuntime() ||
    context.selectedPaths.length === 0 ||
    context.screenPosition === null
  ) {
    return null;
  }

  const request = {
    paths: context.selectedPaths,
    x: Math.round(context.screenPosition.x),
    y: Math.round(context.screenPosition.y),
    extended: context.modifiers.shift,
    traceId: trace?.id,
    ...(tychoCommandIds.length > 0 ? { tychoCommands: tychoCommandIds } : {}),
  };

  return invoke<WindowsShellMenuResult>("show_windows_shell_menu", request);
}

/** Invokes an opaque descriptor token against the current selection. */
export async function invokeWindowsShellMenuAction(
  action: ActionDescriptor,
  selectedPaths: readonly string[],
  trace: WindowsShellTrace | null = null,
): Promise<WindowsShellMenuResult | null> {
  if (
    action.providerId !== WINDOWS_SHELL_PROVIDER_ID ||
    !action.invocationToken ||
    selectedPaths.length === 0 ||
    !isTauriRuntime()
  ) {
    return null;
  }

  return invoke<WindowsShellMenuResult>("invoke_windows_shell_menu_action", {
    invocationToken: action.invocationToken,
    paths: selectedPaths,
    traceId: trace?.id,
  });
}