export type ExplorerTreeFollowMode = "keep-following" | "respect-collapse";

export const EXPLORER_COLLAPSE_STATE_VERSION = 1;

const NON_FOLLOWING_SECTION_IDS = new Set(["recent", "trash"]);

export function normalizeExplorerSourceId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const sectionId = value.trim();
  return sectionId.length > 0 && !NON_FOLLOWING_SECTION_IDS.has(sectionId)
    ? sectionId
    : null;
}

export function isExplorerTreeFollowMode(
  value: unknown,
): value is ExplorerTreeFollowMode {
  return value === "keep-following" || value === "respect-collapse";
}

export interface ExplorerCollapseState {
  version: typeof EXPLORER_COLLAPSE_STATE_VERSION;
  collapsed: Record<string, boolean>;
}

export function normalizeExplorerCollapseState(
  value: unknown,
  defaults: Record<string, boolean>,
): ExplorerCollapseState {
  const result = { ...defaults };
  const isObject =
    typeof value === "object" && value !== null && !Array.isArray(value);
  const candidate = isObject ? (value as Record<string, unknown>) : null;
  const isCurrent =
    candidate?.version === EXPLORER_COLLAPSE_STATE_VERSION &&
    typeof candidate.collapsed === "object" &&
    candidate.collapsed !== null &&
    !Array.isArray(candidate.collapsed);
  const entries = isCurrent ? candidate.collapsed : candidate;

  if (entries) {
    for (const [id, collapsed] of Object.entries(entries)) {
      if (typeof collapsed === "boolean") result[id] = collapsed;
    }
  }
  if (!isCurrent) result.recent = true;

  return {
    version: EXPLORER_COLLAPSE_STATE_VERSION,
    collapsed: result,
  };
}