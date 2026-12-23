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
  type ColumnLayoutController,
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
  columnLayout: ColumnLayoutController;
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
  const isClean = () => props.layout === "clean";
  const isSectionFocus = () => props.layout === "section-focus";
  const isInspector = () => props.layout === "inspector";
  const showCommonControls = () => !isInspector() && props.visibility !== "minimal";
  const showExpandedControls = () => !isInspector() && props.visibility === "expanded";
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
  const inspectorControlsId = `lister-inspector-controls-${createUniqueId()}`;

  // Fixed popups escape both the rail's scrollport and the pane's clipped edge.
  const positionInspectorPopups = () => {
    if (!isInspector() || !chromeRef) return;
    const rail = chromeRef.getBoundingClientRect();
    const position = (el: HTMLElement, button: HTMLElement, tooltip: boolean) => {
      const anchor = button.getBoundingClientRect();
      const left = rail.right + 4;
      let top = tooltip
        ? anchor.top + (anchor.height - el.offsetHeight) / 2
        : anchor.bottom - el.offsetHeight;
      // Select portals its listbox below the trigger (4px gap, 240px maximum).
      const sort = !tooltip && el.querySelector(".lister-sort-select");
      if (sort) {
        const sortBottom = sort.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
        top = Math.min(top, window.innerHeight - sortBottom - 248);
      }
      el.style.left = `${left + el.offsetWidth <= window.innerWidth - 4
        ? left
        : rail.left - el.offsetWidth - 4}px`;
      el.style.top = `${Math.max(4, Math.min(top, window.innerHeight - el.offsetHeight - 4))}px`;
    };
    if (advancedPanelOpen() && advancedDialogRef && advancedPanelOpenerRef) {
      position(advancedDialogRef, advancedPanelOpenerRef, false);
    }
    for (const button of chromeRef.querySelectorAll<HTMLButtonElement>("button:hover, button:focus-visible")) {
      const tooltip = button.querySelector<HTMLElement>(".lister-minimal-tooltip");
      if (tooltip) position(tooltip, button, true);
    }
  };

  const closeAdvancedPanel = (restoreFocus = false) => {
    setAdvancedPanelOpen(false);
    if (restoreFocus) advancedPanelOpenerRef?.focus({ preventScroll: true });
  };

  const openAdvancedPanel = (opener: HTMLButtonElement) => {
    advancedPanelOpenerRef = opener;
    setAdvancedPanelOpen(true);
    queueMicrotask(() => {
      positionInspectorPopups();
      advancedDialogRef
        ?.querySelector<HTMLButtonElement>(isInspector() ? ".lister-sort-select" : ".viewmode-btn")
        ?.focus({ preventScroll: true });
    });
  };

  const updateCompactState = () => {
    const paneWidth = chromeRef?.parentElement?.clientWidth ?? 0;
    const nextCompact = paneWidth > 0 && paneWidth < 520;
    setCompact(nextCompact);
    positionInspectorPopups();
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
        !(event.target instanceof Element && event.target.closest(".app-select-listbox")) &&
        !userManualDialogState.isOpen() &&
        !advancedPanelRef.contains(event.target as Node)
      ) {
        closeAdvancedPanel();
      }
    };
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (userManualDialogState.isOpen()) return;
      if (advancedDialogRef?.querySelector('[aria-haspopup="listbox"][aria-expanded="true"]')) return;
      if (advancedPanelOpen()) {
        event.preventDefault();
        event.stopPropagation();
        closeAdvancedPanel(true);
      }
    };
    const resizeObserver = new ResizeObserver(updateCompactState);
    if (chromeRef?.parentElement) resizeObserver.observe(chromeRef.parentElement);
    if (chromeRef && isInspector()) {
      chromeRef.addEventListener("scroll", positionInspectorPopups);
      window.addEventListener("resize", positionInspectorPopups);
      onCleanup(() => {
        chromeRef?.removeEventListener("scroll", positionInspectorPopups);
        window.removeEventListener("resize", positionInspectorPopups);
      });
    }
    updateCompactState();
    // Rail buttons stop bubbling to the pane; still dismiss another rail's popup.
    const capture = isInspector();
    window.addEventListener("click", handleWindowClick, capture);
    window.addEventListener("keydown", handleWindowKeyDown, true);
    onCleanup(() => {
      resizeObserver.disconnect();
      window.removeEventListener("click", handleWindowClick, capture);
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
      }}
      role="toolbar"
      aria-orientation={isInspector() ? "vertical" : undefined}
      aria-label={`${props.ariaLabel} controls`}
      data-lister-layout={props.layout}
      data-lister-control-visibility={props.visibility}
      onClick={(event) => event.stopPropagation()}
      onMouseOver={positionInspectorPopups}
      onFocusIn={() => {
        if (isInspector()) props.onActivate();
        positionInspectorPopups();
      }}
      onKeyDown={(event) => {
        if (!isInspector()) return;
        event.stopPropagation();
        if (advancedPanelOpen() || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        const buttons = Array.from(chromeRef!.querySelectorAll<HTMLButtonElement>("button"));
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        if (index < 0) return;
        if (event.key === "ArrowDown") buttons[index + 1]?.focus();
        else if (event.key === "ArrowUp") buttons[index - 1]?.focus();
        else if (event.key === "Home") buttons[0].focus();
        else if (event.key === "End") buttons[buttons.length - 1].focus();
        else return;
        event.preventDefault();
      }}
    >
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
            <ListerPresentationControls
              activeMode={props.activeMode}
              ariaLabel={props.ariaLabel}
              onActivate={props.onActivate}
              onModeChange={(mode) => handleModeChange(mode)}
            />
            <Show when={!isSectionFocus()}>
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
        {!isClean() && !isSectionFocus() && showExpandedControls() && (
          <>
            <Select
              class="lister-organization-select"
              ariaLabel="Organize file list"
              value={props.itemSeparation}
              options={ORGANIZATION_OPTIONS}
              onChange={(value) => handleOrganizationChange(value)}
            />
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
          </>
        )}
        </div>
        <div
          class="lister-chrome-actions"
          classList={{ "lister-inspector-footer": isInspector() }}
        >
          <Show when={isInspector()}>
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
                isInspector()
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
              <Show when={isInspector()}>
                <span class="lister-minimal-tooltip" role="tooltip">
                  {props.showHidden ? "Hide hidden items" : "Show hidden items"}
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
                  isInspector()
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
                <Show when={isInspector()}>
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
              <Show when={!isInspector()}>
              <div class="lister-advanced-panel-group">
                <span class="lister-advanced-panel-label">View</span>
                <ListerPresentationControls
                  activeMode={props.activeMode}
                  ariaLabel="Choose file list view"
                  onActivate={props.onActivate}
                  onModeChange={(mode) => handleModeChange(mode, true)}
                />
              </div>
              </Show>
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
              <Show when={!isInspector()}>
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
              </Show>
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
                  aria-label="Filter file list"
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
              <Show when={props.activeMode === "list" || props.activeMode === "tree"}>
                <label class="lister-manual-widths">
                  <input
                    type="checkbox"
                    checked={props.columnLayout.manualWidths()}
                    onChange={(event) => {
                      props.onActivate();
                      props.columnLayout.setManualWidths(event.currentTarget.checked);
                    }}
                  />
                  Use manual widths and scroll
                </label>
              </Show>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}