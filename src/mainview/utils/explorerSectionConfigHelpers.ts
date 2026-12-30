export interface ExplorerSectionConfig {
  /** User-preferred section order. An empty list follows platform order. */
  order: string[];
  /** Hidden section ids remain ordered so showing them restores their position. */
  hidden: string[];
}

export type ExplorerSectionDropPosition = "before" | "after";

export function createDefaultExplorerSectionConfig(): ExplorerSectionConfig {
  return { order: [], hidden: [] };
}

function normalizeSectionIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const id = entry.trim();
    if (id.length === 0 || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

export function normalizeExplorerSectionConfig(
  value: unknown,
): ExplorerSectionConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return createDefaultExplorerSectionConfig();
  }

  const candidate = value as Partial<ExplorerSectionConfig>;
  return {
    order: normalizeSectionIds(candidate.order),
    hidden: normalizeSectionIds(candidate.hidden),
  };
}

/**
 * Reconciles profile preferences with the active platform catalog. Configured
 * ids available on this machine come first; new catalog ids append in the
 * platform's default order.
 */
export function resolveExplorerSectionOrder(
  config: ExplorerSectionConfig,
  catalogIds: readonly string[],
): string[] {
  const normalizedCatalog = normalizeSectionIds(catalogIds);
  const available = new Set(normalizedCatalog);
  const configured = config.order.filter((id) => available.has(id));
  const configuredSet = new Set(configured);
  return [
    ...configured,
    ...normalizedCatalog.filter((id) => !configuredSet.has(id)),
  ];
}

export function toggleExplorerSectionHidden(
  config: ExplorerSectionConfig,
  sectionId: string,
): ExplorerSectionConfig {
  return {
    ...config,
    hidden: config.hidden.includes(sectionId)
      ? config.hidden.filter((id) => id !== sectionId)
      : [...config.hidden, sectionId],
  };
}

function persistActiveOrder(
  config: ExplorerSectionConfig,
  catalogIds: readonly string[],
  activeOrder: string[],
): ExplorerSectionConfig {
  const available = new Set(normalizeSectionIds(catalogIds));
  const unavailable = config.order.filter((id) => !available.has(id));
  return { ...config, order: [...activeOrder, ...unavailable] };
}

export function moveExplorerSection(
  config: ExplorerSectionConfig,
  catalogIds: readonly string[],
  sectionId: string,
  direction: "up" | "down",
): ExplorerSectionConfig {
  const order = resolveExplorerSectionOrder(config, catalogIds);
  const index = order.indexOf(sectionId);
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (index === -1 || targetIndex < 0 || targetIndex >= order.length) {
    return config;
  }

  const nextOrder = [...order];
  [nextOrder[index], nextOrder[targetIndex]] = [
    nextOrder[targetIndex],
    nextOrder[index],
  ];
  return persistActiveOrder(config, catalogIds, nextOrder);
}

export function dropExplorerSection(
  config: ExplorerSectionConfig,
  catalogIds: readonly string[],
  sectionId: string,
  targetSectionId: string,
  position: ExplorerSectionDropPosition,
): ExplorerSectionConfig {
  const order = resolveExplorerSectionOrder(config, catalogIds);
  if (
    sectionId === targetSectionId ||
    !order.includes(sectionId) ||
    !order.includes(targetSectionId)
  ) {
    return config;
  }

  const nextOrder = order.filter((id) => id !== sectionId);
  const targetIndex = nextOrder.indexOf(targetSectionId);
  nextOrder.splice(position === "before" ? targetIndex : targetIndex + 1, 0, sectionId);
  return persistActiveOrder(config, catalogIds, nextOrder);
}