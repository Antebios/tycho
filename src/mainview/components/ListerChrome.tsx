import {
  createEffect,
  createSignal,
  createUniqueId,
  For,
  onCleanup,
  onMount,
  Show,
  type JSX,
} from "solid-js";
import type { ViewMode } from "../state/settingsStore";
import type { SortBy } from "../state/fileListStore";
import { userManualDialogState } from "../state/userManualDialogState";
import { ProductIcon } from "./ProductIcon";
import { Select } from "./Select";
import type {
  ListerControlLayout,
  ListerControlVisibility,
  ListerItemSeparation,
} from "../utils/listerPresentationHelpers";
import {
  ALL_COLUMN_KEYS,
  toggleFileListColumn,
} from "../utils/fileListColumnsHelpers";
import {
  COLUMN_LABELS,
  type ColumnKey,
} from "../utils/columnLayoutController";
import type { ProductIconId } from "../utils/productIconIds";
import { ContextualHelpButton } from "./ContextualHelpButton";

const VIEW_MODES: ReadonlyArray<{
  value: ViewMode;
  label: string;
  /** Full name for titles and accessible names when `label` is abbreviated. */
  name?: string;
  icon: ProductIconId;
}> = [
  { value: "list", label: "List", icon: "list-flat" },
  { value: "tree", label: "Tree", icon: "list-tree" },
  { value: "icon", label: "Icon", icon: "preview" },
  { value: "grid", label: "Grid", icon: "layout" },
  { value: "thumbnail", label: "Thumbs", name: "Thumbnail", icon: "file-media" },
];

const viewModeName = (mode: { label: string; name?: string }) =>
  mode.name ?? mode.label;

const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "modified", label: "Modified" },
  { value: "size", label: "Size" },
  { value: "type", label: "Type" },
  { value: "created", label: "Created" },
  { value: "accessed", label: "Accessed" },
  { value: "attributes", label: "Attributes" },
];

const ORGANIZATION_OPTIONS: {
  value: ListerItemSeparation;
  label: string;
  icon: ProductIconId;
}[] = [
  { value: "sections", label: "Sections", icon: "list-selection" },
  { value: "folders-first", label: "Folders first", icon: "folder" },
  { value: "mixed", label: "Mixed", icon: "list-unordered" },
  { value: "files-first", label: "Files first", icon: "files" },
];

type ListerPresentationControlsProps = {
  activeMode: ViewMode;
  ariaLabel: string;
  onActivate: () => void;
  onModeChange: (mode: ViewMode) => void;
};

export function ListerPresentationControls(
  props: ListerPresentationControlsProps,
): JSX.Element {
  return (
    <div
      class="viewmode-selector"
      role="group"
      aria-label={props.ariaLabel}
      onClick={(event) => event.stopPropagation()}
    >
      <For each={VIEW_MODES}>
        {(mode) => (
          <button
            type="button"
            class="viewmode-btn"
            classList={{ "is-active": props.activeMode === mode.value }}
            aria-pressed={props.activeMode === mode.value}
            aria-label={mode.name ? `${mode.name} view` : undefined}
            title={`${viewModeName(mode)} view`}
            onClick={() => {
              props.onActivate();
              props.onModeChange(mode.value);
            }}
          >
            {mode.label}
          </button>
        )}
      </For>
    </div>
  );
}

type ListerChromeProps = ListerPresentationControlsProps & {
  activeSort: SortBy;
  sortAscending: boolean;
  itemSeparation: ListerItemSeparation;
  showHidden: boolean;
  filterText: string;
  columns: ColumnKey[];
  layout: ListerControlLayout;
  visibility: ListerControlVisibility;
  surface?: "header" | "rail";
  onSortChange: (sortBy: SortBy) => void;
  onToggleSortDirection: () => void;
  onItemSeparationChange: (itemSeparation: ListerItemSeparation) => void;
  onToggleShowHidden: () => void;
  onFilterChange: (filterText: string) => void;
  onColumnsChange: (columns: ColumnKey[]) => void;
};

export function ListerChrome(props: ListerChromeProps): JSX.Element {
  const [advancedPanelOpen, setAdvancedPanelOpen] = createSignal(false);
  const [compact, setCompact] = createSignal(false);
  const [inspectorExpanded, setInspectorExpanded] = createSignal(true);
  const isClean = () => props.layout === "clean";
  const isSectionFocus = () => props.layout === "section-focus";
  const isInspector = () => props.layout === "inspector";
  const showCommonControls = () => props.visibility !== "minimal";
  const showExpandedControls = () => props.visibility === "expanded";
  const activeModeLabel = () =>
    VIEW_MODES.find((mode) => mode.value === props.activeMode)?.name ??
    VIEW_MODES.find((mode) => mode.value === props.activeMode)?.label ??
    props.activeMode;
  const activeSortLabel = () =>
    SORT_OPTIONS.find((option) => option.value === props.activeSort)?.label ??
    props.activeSort;
  let chromeRef: HTMLDivElement | undefined;
  let advancedPanelRef: HTMLDivElement | undefined;
  let advancedDialogRef: HTMLDivElement | undefined;
  let advancedPanelOpenerRef: HTMLButtonElement | undefined;
  let inspectorHandleRef: HTMLButtonElement | undefined;
  const inspectorControlsId = `lister-inspector-controls-${createUniqueId()}`;

  const closeAdvancedPanel = (restoreFocus = false) => {
    setAdvancedPanelOpen(false);
    if (restoreFocus) advancedPanelOpenerRef?.focus({ preventScroll: true });
  };

  const openAdvancedPanel = (opener: HTMLButtonElement) => {
    advancedPanelOpenerRef = opener;
    setAdvancedPanelOpen(true);
    queueMicrotask(() => {
      advancedDialogRef
        ?.querySelector<HTMLButtonElement>(".viewmode-btn")
        ?.focus({ preventScroll: true });
    });
  };

  const updateCompactState = () => {
    const paneWidth = chromeRef?.parentElement?.clientWidth ?? 0;
    const nextCompact = paneWidth > 0 && paneWidth < 520;
    const compactChanged = nextCompact !== compact();
    setCompact(nextCompact);
    if (isInspector() && compactChanged) {
      setInspectorExpanded(!nextCompact);
    }
  };

  const handleOrganizationChange = (value: string, closePanel = false) => {
    props.onActivate();
    props.onItemSeparationChange(value as ListerItemSeparation);
    if (closePanel) closeAdvancedPanel(true);
  };

  const handleSortChange = (value: string, closePanel = false) => {
    props.onActivate();
    props.onSortChange(value as SortBy);
    if (closePanel) closeAdvancedPanel(true);
  };

  const handleModeChange = (mode: ViewMode, closePanel = false) => {
    props.onModeChange(mode);
    if (closePanel) closeAdvancedPanel(true);
  };

  onMount(() => {
    const handleWindowClick = (event: MouseEvent) => {
      if (
        advancedPanelOpen() &&
        advancedPanelRef &&
        !advancedPanelRef.contains(event.target as Node)
      ) {
        closeAdvancedPanel();
      }
    };
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (userManualDialogState.isOpen()) return;
      if (advancedPanelOpen()) {
        event.preventDefault();
        event.stopPropagation();
        closeAdvancedPanel(true);
      } else if (isInspector() && inspectorExpanded()) {
        event.preventDefault();
        event.stopPropagation();
        setInspectorExpanded(false);
        inspectorHandleRef?.focus({ preventScroll: true });
      }
    };
    const resizeObserver = new ResizeObserver(updateCompactState);
    if (chromeRef?.parentElement) resizeObserver.observe(chromeRef.parentElement);
    updateCompactState();
    window.addEventListener("click", handleWindowClick);
    window.addEventListener("keydown", handleWindowKeyDown, true);
    onCleanup(() => {
      resizeObserver.disconnect();
      window.removeEventListener("click", handleWindowClick);
      window.removeEventListener("keydown", handleWindowKeyDown, true);
    });
  });

  createEffect(() => {
    props.layout;
    updateCompactState();
  });

  return (
    <div
      ref={chromeRef}
      class="lister-chrome"
      classList={{
        "lister-chrome-balanced": props.layout === "balanced",
        "lister-chrome-section-focus": isSectionFocus(),
        "lister-chrome-inspector": isInspector(),
        "lister-chrome-rail": props.surface === "rail",
        "is-compact": compact(),
        "is-expanded": inspectorExpanded(),
      }}
      role="toolbar"
      aria-label={`${props.ariaLabel} controls`}
      data-lister-layout={props.layout}
      data-lister-control-visibility={props.visibility}
      onClick={(event) => event.stopPropagation()}
    >
      <Show when={isInspector() && props.visibility !== "minimal"}>
        <button
          type="button"
          ref={inspectorHandleRef}
          class="lister-inspector-handle"
          aria-expanded={inspectorExpanded()}
          aria-controls={inspectorControlsId}
          onClick={() => {
            props.onActivate();
            setInspectorExpanded((expanded) => !expanded);
          }}
        >
          <span>View controls</span>
          <ProductIcon icon="chevron-left" />
        </button>
      </Show>
      <div
        id={isInspector() ? inspectorControlsId : undefined}
        class="lister-chrome-controls"
      >
        <div class="lister-chrome-body">
        {props.visibility === "minimal" && !isInspector() && (
          <span
            class="lister-presentation-summary"
            aria-label={`Current view ${activeModeLabel()}, sorted by ${activeSortLabel()} ${
              props.sortAscending ? "ascending" : "descending"
            }`}
          >
            {activeModeLabel()} / {activeSortLabel()}{" "}
            {props.sortAscending ? "asc" : "desc"}
          </span>
        )}
        {isClean() && showCommonControls() && (
          <>
            <button
              type="button"
              class="lister-clean-capsule"
              aria-label={`Change file list view. Current view: ${activeModeLabel()}`}
              onClick={(event) => {
                event.stopPropagation();
                props.onActivate();
                openAdvancedPanel(event.currentTarget);
              }}
            >
              <ProductIcon icon="list-selection" />
              <span>{activeModeLabel()}</span>
              <ProductIcon icon="chevron-down" />
            </button>
            <button
              type="button"
              class="lister-clean-capsule"
              aria-label={`Change sorting and organization. Sorted by ${activeSortLabel()} ${
                props.sortAscending ? "ascending" : "descending"
              }; ${props.itemSeparation}`}
              onClick={(event) => {
                event.stopPropagation();
                props.onActivate();
                openAdvancedPanel(event.currentTarget);
              }}
            >
              <ProductIcon icon="sort-precedence" />
              <span>
                {activeSortLabel()} ·{" "}
                {props.itemSeparation === "sections"
                  ? "Sections"
                  : ORGANIZATION_OPTIONS.find(
                      (option) => option.value === props.itemSeparation,
                    )?.label}
              </span>
              <ProductIcon icon="chevron-down" />
            </button>
          </>
        )}
        {isSectionFocus() && showExpandedControls() && (
          <Select
            class="lister-organization-select lister-section-focus-organization"
            ariaLabel="Organize file list"
            value={props.itemSeparation}
            options={ORGANIZATION_OPTIONS}
            onChange={(value) => {
              props.onActivate();
              props.onItemSeparationChange(value as ListerItemSeparation);
            }}
          />
        )}
        {!isClean() && showCommonControls() && (
          <>
            {isInspector() && <span class="lister-inspector-label">View</span>}
            <ListerPresentationControls
              activeMode={props.activeMode}
              ariaLabel={props.ariaLabel}
              onActivate={props.onActivate}
              onModeChange={(mode) => handleModeChange(mode)}
            />
            <Show when={!isSectionFocus()}>
              {isInspector() && (
                <span class="lister-inspector-label">Sort</span>
              )}
              <div
                class="lister-sort-controls"
                onClick={(event) => event.stopPropagation()}
              >
                <Select
                  class="lister-sort-select"
                  ariaLabel="Sort file list by"
                  value={props.activeSort}
                  options={SORT_OPTIONS}
                  onChange={(value) => handleSortChange(value)}
                />
                <button
                  type="button"
                  class="lister-sort-direction"
                  aria-label={
                    props.sortAscending
                      ? "Sort ascending; activate to sort descending"
                      : "Sort descending; activate to sort ascending"
                  }
                  aria-pressed={!props.sortAscending}
                  title={
                    props.sortAscending ? "Sort descending" : "Sort ascending"
                  }
                  onClick={() => {
                    props.onActivate();
                    props.onToggleSortDirection();
                  }}
                >
                  {props.sortAscending ? "↑" : "↓"}
                </button>
              </div>
            </Show>
          </>
        )}
        {isInspector() && showCommonControls() && (
          <span class="lister-inspector-label">Organize</span>
        )}
        {props.layout !== "clean" &&
          !isSectionFocus() &&
          (showExpandedControls() || (isInspector() && showCommonControls())) && (
            <Select
              class="lister-organization-select"
              ariaLabel="Organize file list"
              value={props.itemSeparation}
              options={ORGANIZATION_OPTIONS}
              onChange={(value) => handleOrganizationChange(value)}
            />
          )}
        {!isClean() && !isSectionFocus() && showExpandedControls() && (
          <>
            {isInspector() && (
              <label
                class="lister-inspector-label"
                for={`${inspectorControlsId}-inline-filter`}
              >
                Filter
              </label>
            )}
            <input
              id={
                isInspector()
                  ? `${inspectorControlsId}-inline-filter`
                  : undefined
              }
              type="search"
              class="lister-filter-input"
              aria-label="Filter file list"
              value={props.filterText}
              placeholder={isInspector() ? "Filter current tab" : "Filter"}
              onInput={(event) => {
                props.onActivate();
                props.onFilterChange(event.currentTarget.value);
              }}
            />
          </>
        )}
        {!isClean() && !isSectionFocus() && showExpandedControls() && (
          <Show
            when={isInspector()}
            fallback={
              <details class="lister-columns-control">
                <summary>Columns</summary>
                <div class="lister-columns-panel">
                  <For each={ALL_COLUMN_KEYS}>
                    {(column) => (
                      <label>
                        <input
                          type="checkbox"
                          checked={props.columns.includes(column)}
                          onChange={() => {
                            props.onActivate();
                            props.onColumnsChange(
                              toggleFileListColumn(props.columns, column),
                            );
                          }}
                        />
                        {COLUMN_LABELS[column]}
                      </label>
                    )}
                  </For>
                </div>
              </details>
            }
          >
            <span class="lister-inspector-label">Columns</span>
            <div class="lister-inspector-columns">
              <For each={ALL_COLUMN_KEYS}>
                {(column) => (
                  <label>
                    <input
                      type="checkbox"
                      checked={props.columns.includes(column)}
                      onChange={() => {
                        props.onActivate();
                        props.onColumnsChange(
                          toggleFileListColumn(props.columns, column),
                        );
                      }}
                    />
                    {COLUMN_LABELS[column]}
                  </label>
                )}
              </For>
            </div>
          </Show>
        )}
        </div>
        <div
          class="lister-chrome-actions"
          classList={{ "lister-inspector-footer": isInspector() }}
        >
          <Show when={isInspector() && props.visibility === "minimal"}>
            <div
              class="lister-minimal-toggle-group"
              role="group"
              aria-label="View"
            >
              <For each={VIEW_MODES}>
                {(mode) => (
                  <button
                    type="button"
                    class="lister-minimal-toggle"
                    aria-label={`${viewModeName(mode)} view`}
                    aria-pressed={props.activeMode === mode.value}
                    onClick={() => {
                      props.onActivate();
                      handleModeChange(mode.value);
                    }}
                  >
                    <ProductIcon icon={mode.icon} />
                    <span class="lister-minimal-tooltip" role="tooltip">
                      {viewModeName(mode)} view
                    </span>
                  </button>
                )}
              </For>
            </div>
            <div
              class="lister-minimal-toggle-group"
              role="group"
              aria-label="Organize"
            >
              <For each={ORGANIZATION_OPTIONS}>
                {(option) => (
                  <button
                    type="button"
                    class="lister-minimal-toggle"
                    aria-label={option.label}
                    aria-pressed={props.itemSeparation === option.value}
                    onClick={() => handleOrganizationChange(option.value)}
                  >
                    <ProductIcon icon={option.icon} />
                    <span class="lister-minimal-tooltip" role="tooltip">
                      {option.label}
                    </span>
                  </button>
                )}
              </For>
            </div>
          </Show>
          <div
            class="lister-utility-group"
            role="group"
            aria-label="Utility"
          >
            <button
              type="button"
              class="lister-hidden-items-toggle"
              aria-label={
                props.showHidden ? "Hide hidden items" : "Show hidden items"
              }
              aria-pressed={props.showHidden}
              title={
                isInspector() && props.visibility === "minimal"
                  ? undefined
                  : props.showHidden
                    ? "Hide hidden items"
                    : "Show hidden items"
              }
              onClick={() => {
                props.onActivate();
                props.onToggleShowHidden();
              }}
            >
              <ProductIcon icon={props.showHidden ? "eye" : "eye-closed"} />
              <Show when={isInspector() && props.visibility === "minimal"}>
                <span class="lister-minimal-tooltip" role="tooltip">
                  {props.showHidden ? "Hide hidden items" : "Show hidden items"}
                </span>
              </Show>
              <Show
                when={
                  isInspector() &&
                  props.visibility !== "minimal" &&
                  inspectorExpanded()
                }
              >
                <span>
                  {props.showHidden ? "Hidden items shown" : "Hidden items hidden"}
                </span>
              </Show>
            </button>
            <div class="lister-advanced-panel-wrap" ref={advancedPanelRef}>
              <button
                type="button"
                class="lister-advanced-panel-trigger"
                aria-label="More presentation options"
                aria-haspopup="dialog"
                aria-expanded={advancedPanelOpen()}
                title={
                  isInspector() && props.visibility === "minimal"
                    ? undefined
                    : "More presentation options"
                }
                onClick={(event) => {
                  event.stopPropagation();
                  props.onActivate();
                  if (advancedPanelOpen()) {
                    closeAdvancedPanel();
                  } else {
                    openAdvancedPanel(event.currentTarget);
                  }
                }}
              >
                <ProductIcon icon="ellipsis" />
                <Show when={isInspector() && props.visibility === "minimal"}>
                  <span class="lister-minimal-tooltip" role="tooltip">
                    More presentation options
                  </span>
                </Show>
              </button>
            {advancedPanelOpen() && (
              <div
                ref={advancedDialogRef}
                class="lister-advanced-panel"
                role="dialog"
                aria-label="Presentation options"
                onClick={(event) => event.stopPropagation()}
              >
              <div class="lister-advanced-panel-heading">
                <span>Presentation options</span>
                <ContextualHelpButton
                  topicId="view-modes"
                  label="Open Presentation Options help"
                />
              </div>
              <div class="lister-advanced-panel-group">
                <span class="lister-advanced-panel-label">View</span>
                <ListerPresentationControls
                  activeMode={props.activeMode}
                  ariaLabel="Choose file list view"
                  onActivate={props.onActivate}
                  onModeChange={(mode) => handleModeChange(mode, true)}
                />
              </div>
              <div class="lister-advanced-panel-group">
                <span class="lister-advanced-panel-label">Sort</span>
                <div class="lister-sort-controls">
                  <Select
                    class="lister-sort-select"
                    ariaLabel="Sort file list by"
                    value={props.activeSort}
                    options={SORT_OPTIONS}
                    onChange={(value) => handleSortChange(value, true)}
                  />
                  <button
                    type="button"
                    class="lister-sort-direction"
                    aria-label={
                      props.sortAscending
                        ? "Sort ascending; activate to sort descending"
                        : "Sort descending; activate to sort ascending"
                    }
                    aria-pressed={!props.sortAscending}
                    title={
                      props.sortAscending ? "Sort descending" : "Sort ascending"
                    }
                    onClick={() => {
                      props.onActivate();
                      props.onToggleSortDirection();
                      closeAdvancedPanel(true);
                    }}
                  >
                    {props.sortAscending ? "↑" : "↓"}
                  </button>
                </div>
              </div>
              <div class="lister-advanced-panel-group">
                <span class="lister-advanced-panel-label">Organize</span>
                <Select
                  class="lister-organization-select"
                  ariaLabel="Organize file list"
                  value={props.itemSeparation}
                  options={ORGANIZATION_OPTIONS}
                  onChange={(value) => handleOrganizationChange(value, true)}
                />
              </div>
              <div class="lister-advanced-panel-group">
                <span class="lister-advanced-panel-label">Visibility</span>
                <button
                  type="button"
                  class="lister-advanced-hidden-toggle"
                  aria-pressed={props.showHidden}
                  onClick={() => {
                    props.onActivate();
                    props.onToggleShowHidden();
                  }}
                >
                  <ProductIcon icon={props.showHidden ? "eye" : "eye-closed"} />
                  {props.showHidden
                    ? "Hidden items shown"
                    : "Hidden items hidden"}
                </button>
              </div>
              <div class="lister-advanced-panel-group">
                <label
                  class="lister-advanced-panel-label"
                  for={`${inspectorControlsId}-filter`}
                >
                  Filter
                </label>
                <input
                  id={`${inspectorControlsId}-filter`}
                  type="search"
                  class="lister-filter-input"
                  value={props.filterText}
                  placeholder="Filter current tab"
                  onInput={(event) => {
                    props.onActivate();
                    props.onFilterChange(event.currentTarget.value);
                  }}
                />
              </div>
              <div class="lister-advanced-panel-group">
                <span class="lister-advanced-panel-label">Columns</span>
                <div class="lister-advanced-columns">
                  <For each={ALL_COLUMN_KEYS}>
                    {(column) => (
                      <label>
                        <input
                          type="checkbox"
                          checked={props.columns.includes(column)}
                          onChange={() => {
                            props.onActivate();
                            props.onColumnsChange(
                              toggleFileListColumn(props.columns, column),
                            );
                          }}
                        />
                        {COLUMN_LABELS[column]}
                      </label>
                    )}
                  </For>
                </div>
              </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}