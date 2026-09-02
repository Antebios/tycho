import { invoke } from "@tauri-apps/api/core";
import type {
  LinuxActionDescription,
  LinuxActionInvocationResult,
  LinuxActionProviderStatus,
} from "../../types/tauri.types";
import type { ActionProvider } from "./actionBroker";
import {
  resolveProviderPresentation,
  type ActionDescriptor,
} from "./actionProviderTypes";
import type { ContextMenuSettings } from "./settingsStoreHelpers";
import { isTauriRuntime } from "./tauri";

export const GNOME_GIO_PROVIDER_ID = "gnome-gio";
export const GNOME_GIO_OPEN_WITH_ACTION_ID = "gnome-gio.open-with";

function getStatus(
  signal: AbortSignal,
): Promise<LinuxActionProviderStatus | null> {
  if (!isTauriRuntime() || signal.aborted) return Promise.resolve(null);
  return invoke<LinuxActionProviderStatus>("get_gnome_gio_provider_status")
    .then((status) => (signal.aborted || !status.available ? null : status))
    .catch(() => null);
}

function createActions(
  description: LinuxActionDescription,
): ActionDescriptor[] {
  if (description.actions.length === 0) return [];
  return [
    {
      id: GNOME_GIO_OPEN_WITH_ACTION_ID,
      providerId: GNOME_GIO_PROVIDER_ID,
      title: "Open With",
      kind: "submenu",
      enabled: true,
      pinEligible: false,
      rankEligible: false,
      children: description.actions.map((action) => ({
        id: `${GNOME_GIO_PROVIDER_ID}.item.${action.invocationToken}`,
        providerId: GNOME_GIO_PROVIDER_ID,
        title: action.title,
        kind: "command",
        enabled: action.enabled,
        pinEligible: false,
        rankEligible: false,
        invocationToken: action.invocationToken,
      })),
    },
  ];
}

export const gnomeGioProvider: ActionProvider = {
  timeoutMs: 500,
  cacheTtlMs: 0,
  capability: {
    id: GNOME_GIO_PROVIDER_ID,
    label: "GNOME/GIO",
    available: true,
    supportedPresentations: ["inline", "submenu"],
    defaultPresentation: "submenu",
  },

  async getActions(context, signal) {
    if (
      !isTauriRuntime() ||
      context.selectedPaths.length !== 1 ||
      context.selectionKind !== "files"
    ) {
      return [];
    }
    if (!(await getStatus(signal))) return [];
    try {
      const description = await invoke<LinuxActionDescription>(
        "describe_gnome_gio_actions",
        { paths: context.selectedPaths },
      );
      return signal.aborted ? [] : createActions(description);
    } catch {
      return [];
    }
  },
};

export function isGnomeGioProviderEnabled(
  settings: ContextMenuSettings,
): boolean {
  return (
    settings.providerSources[GNOME_GIO_PROVIDER_ID] &&
    resolveProviderPresentation({
      experience: settings.experience,
      override: settings.providerPresentations[GNOME_GIO_PROVIDER_ID],
      capability: gnomeGioProvider.capability,
    }) !== "hidden"
  );
}

export async function invokeGnomeGioAction(
  action: ActionDescriptor,
  selectedPaths: readonly string[],
): Promise<LinuxActionInvocationResult | null> {
  if (
    action.providerId !== GNOME_GIO_PROVIDER_ID ||
    !action.invocationToken ||
    selectedPaths.length !== 1 ||
    !isTauriRuntime()
  ) {
    return null;
  }
  return invoke<LinuxActionInvocationResult>("invoke_gnome_gio_action", {
    invocationToken: action.invocationToken,
    paths: selectedPaths,
  });
}
