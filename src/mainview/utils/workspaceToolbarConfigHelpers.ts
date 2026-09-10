/**
 * Configuration for the workspace display toolbar (shell-level, above both
 * File Listers). Mirrors the `MainToolbarConfig` pattern: a master enable
 * flag plus independently hideable groups. No ordering/reordering support in
 * this scope — see mainToolbarConfigHelpers.ts if that becomes necessary.
 */
export type WorkspaceToolbarGroupId =
  | "controlLayout"
  | "controlVisibility"
  | "newTabOrganization"
  | "density"
  | "split";

export const WORKSPACE_TOOLBAR_GROUPS: ReadonlyArray<{
  id: WorkspaceToolbarGroupId;
  label: string;
}> = [
  { id: "controlLayout", label: "Control layout" },
  { id: "controlVisibility", label: "Control visibility" },
  { id: "newTabOrganization", label: "New-tab organization" },
  { id: "density", label: "Density" },
  { id: "split", label: "Split" },
];

export interface WorkspaceToolbarConfig {
  enabled: boolean;
  hidden: WorkspaceToolbarGroupId[];
}

export function createDefaultWorkspaceToolbarConfig(): WorkspaceToolbarConfig {
  return { enabled: true, hidden: [] };
}

function isWorkspaceToolbarGroupId(
  value: unknown,
): value is WorkspaceToolbarGroupId {
  return (
    typeof value === "string" &&
    WORKSPACE_TOOLBAR_GROUPS.some((group) => group.id === value)
  );
}

export function normalizeWorkspaceToolbarConfig(
  value: unknown,
): WorkspaceToolbarConfig {
  const fallback = createDefaultWorkspaceToolbarConfig();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }

  const candidate = value as Partial<WorkspaceToolbarConfig>;
  const hidden = Array.isArray(candidate.hidden)
    ? [...new Set(candidate.hidden.filter(isWorkspaceToolbarGroupId))]
    : fallback.hidden;

  return {
    enabled:
      typeof candidate.enabled === "boolean"
        ? candidate.enabled
        : fallback.enabled,
    hidden,
  };
}

export function visibleWorkspaceToolbarGroups(
  config: WorkspaceToolbarConfig,
): WorkspaceToolbarGroupId[] {
  if (!config.enabled) return [];
  const hidden = new Set(config.hidden);
  return WORKSPACE_TOOLBAR_GROUPS.map((group) => group.id).filter(
    (id) => !hidden.has(id),
  );
}

export function toggleWorkspaceToolbarGroup(
  config: WorkspaceToolbarConfig,
  groupId: WorkspaceToolbarGroupId,
): WorkspaceToolbarConfig {
  const isHidden = config.hidden.includes(groupId);
  return {
    ...config,
    hidden: isHidden
      ? config.hidden.filter((id) => id !== groupId)
      : [...config.hidden, groupId],
  };
}
