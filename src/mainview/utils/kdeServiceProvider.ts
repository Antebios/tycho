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

export const KDE_SERVICE_PROVIDER_ID = "kde-services";
export const KDE_SERVICE_ACTIONS_MENU_ID = "kde-services.actions";

function getStatus(
  signal: AbortSignal,
): Promise<LinuxActionProviderStatus | null> {
  if (!isTauriRuntime() || signal.aborted) return Promise.resolve(null);
  return invoke<LinuxActionProviderStatus>("get_kde_service_provider_status")
    .then((status) => (signal.aborted || !status.available ? null : status))
    .catch(() => null);
}

export const kdeServiceProvider: ActionProvider = {
  timeoutMs: 500,
  cacheTtlMs: 0,
  capability: {
    id: KDE_SERVICE_PROVIDER_ID,
    label: "KDE services",
    available: true,
    supportedPresentations: ["inline", "submenu"],
    defaultPresentation: "inline",
  },

  async getActions(context, signal) {
    if (!isTauriRuntime() || context.selectedPaths.length === 0) return [];
    if (!(await getStatus(signal))) return [];
    try {
      const description = await invoke<LinuxActionDescription>(
        "describe_kde_service_actions",
        { paths: context.selectedPaths },
      );
      if (signal.aborted) return [];
      if (description.actions.length === 0) return [];
      return [
        {
          id: KDE_SERVICE_ACTIONS_MENU_ID,
          providerId: KDE_SERVICE_PROVIDER_ID,
          title: "KDE Services",
          kind: "submenu",
          enabled: true,
          pinEligible: false,
          rankEligible: false,
          children: description.actions.map((action) => ({
            id: `${KDE_SERVICE_PROVIDER_ID}.item.${action.invocationToken}`,
            providerId: KDE_SERVICE_PROVIDER_ID,
            title: action.title,
            kind: "command",
            enabled: action.enabled,
            pinEligible: false,
            rankEligible: false,
            invocationToken: action.invocationToken,
          })),
        },
      ];
    } catch {
      return [];
    }
  },
};

export function isKdeServiceProviderEnabled(
  settings: ContextMenuSettings,
): boolean {
  return (
    settings.providerSources[KDE_SERVICE_PROVIDER_ID] &&
    resolveProviderPresentation({
      experience: settings.experience,
      override: settings.providerPresentations[KDE_SERVICE_PROVIDER_ID],
      capability: kdeServiceProvider.capability,
    }) !== "hidden"
  );
}

export async function invokeKdeServiceAction(
  action: ActionDescriptor,
  selectedPaths: readonly string[],
): Promise<LinuxActionInvocationResult | null> {
  if (
    action.providerId !== KDE_SERVICE_PROVIDER_ID ||
    !action.invocationToken ||
    selectedPaths.length === 0 ||
    !isTauriRuntime()
  ) {
    return null;
  }
  return invoke<LinuxActionInvocationResult>("invoke_kde_service_action", {
    invocationToken: action.invocationToken,
    paths: selectedPaths,
  });
}
