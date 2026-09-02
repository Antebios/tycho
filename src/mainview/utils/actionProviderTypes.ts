import type { ProductIconId } from "./productIconIds";

export type ContextMenuExperience =
  | "tycho-rendered"
  | "native"
  | "hybrid";

export type ProviderPresentation =
  | "inline"
  | "submenu"
  | "native"
  | "hidden";

export type ProviderPresentationOverride = "inherit" | ProviderPresentation;

export type ActionInvocationSurface =
  | "context-menu"
  | "command-palette"
  | "keyboard";

export interface ActionContext {
  selectedPaths: string[];
  containingDirectory: string;
  selectionKind: "files" | "directories" | "mixed";
  contentTypes: string[];
  surface: ActionInvocationSurface;
  screenPosition: { x: number; y: number } | null;
  modifiers: {
    alt: boolean;
    control: boolean;
    meta: boolean;
    shift: boolean;
  };
}

export type ActionDescriptorKind =
  | "command"
  | "submenu"
  | "nativeMenu"
  | "separator";

export interface ActionDescriptor {
  id: string;
  providerId: string;
  title: string;
  kind: ActionDescriptorKind;
  icon?: ProductIconId;
  enabled: boolean;
  checked?: boolean;
  destructive?: boolean;
  requiresElevation?: boolean;
  pinEligible: boolean;
  rankEligible: boolean;
  children?: ActionDescriptor[];
  failureReason?: string;
  invocationToken?: string;
}

export interface ActionProviderCapability {
  id: string;
  label: string;
  available: boolean;
  supportedPresentations: ProviderPresentation[];
  defaultPresentation: ProviderPresentation;
  unavailableReason?: string;
}

export interface ActionInvocationResult {
  outcome: "completed" | "cancelled" | "failed" | "stale";
  providerId: string;
  actionId: string;
  message?: string;
  fallbackPresentation?: ProviderPresentation;
}

export interface ResolveProviderPresentationOptions {
  experience: ContextMenuExperience;
  override: ProviderPresentationOverride;
  capability: ActionProviderCapability;
  nativeFailed?: boolean;
}

const EXPERIENCE_PREFERENCES: Record<
  ContextMenuExperience,
  ProviderPresentation[]
> = {
  "tycho-rendered": ["inline", "submenu", "native", "hidden"],
  native: ["native", "submenu", "inline", "hidden"],
  hybrid: ["inline", "submenu", "native", "hidden"],
};

export function isContextMenuExperience(
  value: unknown,
): value is ContextMenuExperience {
  return (
    value === "tycho-rendered" || value === "native" || value === "hybrid"
  );
}

export function isProviderPresentationOverride(
  value: unknown,
): value is ProviderPresentationOverride {
  return (
    value === "inherit" ||
    value === "inline" ||
    value === "submenu" ||
    value === "native" ||
    value === "hidden"
  );
}

/**
 * Resolves profile intent through the modes a provider can actually supply.
 * A failed native host is removed from consideration for this invocation.
 */
export function resolveProviderPresentation({
  experience,
  override,
  capability,
  nativeFailed = false,
}: ResolveProviderPresentationOptions): ProviderPresentation {
  if (!capability.available || override === "hidden") return "hidden";

  const supported = capability.supportedPresentations.filter(
    (presentation) => !(nativeFailed && presentation === "native"),
  );
  if (supported.length === 0) return "hidden";

  if (override !== "inherit" && supported.includes(override)) {
    return override;
  }

  const preferences = EXPERIENCE_PREFERENCES[experience];
  return (
    preferences.find((presentation) => supported.includes(presentation)) ??
    (supported.includes(capability.defaultPresentation)
      ? capability.defaultPresentation
      : supported[0])
  );
}
