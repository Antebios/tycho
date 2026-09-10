import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import type { JSX } from "solid-js";
import { settingsStore } from "../state/settingsStore";
import { paneStore } from "../state/paneStore";
import { explorerStore } from "../state/explorerStore";
import { ProductIcon } from "./ProductIcon";
import { Select } from "./Select";
import {
  WORKSPACE_TOOLBAR_GROUPS,
  visibleWorkspaceToolbarGroups,
  type WorkspaceToolbarGroupId,
} from "../utils/workspaceToolbarConfigHelpers";
import type {
  DensityPreset,
} from "../utils/settingsStoreHelpers";
import type {
  ListerControlLayout,
  ListerControlVisibility,
  ListerItemSeparation,
} from "../utils/listerPresentationHelpers";

const LAYOUT_OPTIONS: { value: ListerControlLayout; label: string }[] = [
  { value: "clean", label: "Clean" },
  { value: "balanced", label: "Balanced" },
  { value: "section-focus", label: "Section Focus" },
  { value: "inspector", label: "Inspector" },
];

const VISIBILITY_OPTIONS: { value: ListerControlVisibility; label: string }[] = [
  { value: "minimal", label: "Minimal" },
  { value: "standard", label: "Standard" },
  { value: "expanded", label: "Expanded" },
];

const ORGANIZATION_OPTIONS: { value: ListerItemSeparation; label: string }[] = [
  { value: "sections", label: "Sections" },
  { value: "folders-first", label: "Folders first" },
  { value: "mixed", label: "Mixed" },
  { value: "files-first", label: "Files first" },
];

const DENSITY_OPTIONS: { value: DensityPreset; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "spacious", label: "Spacious" },
];

const GROUP_LABELS: Record<WorkspaceToolbarGroupId, string> = Object.fromEntries(
  WORKSPACE_TOOLBAR_GROUPS.map((group) => [group.id, group.label]),
) as Record<WorkspaceToolbarGroupId, string>;

/**
 * Shell-level toolbar shown above both File Listers (replaces the decorative
 * "Workspace" panel header). Layout, Control Visibility, and Density apply
 * immediately to both panes; New-tab Organization only seeds tabs created
 * afterward; Split controls workspace pane geometry.
 */
export function WorkspaceDisplayToolbar(): JSX.Element {
  const [compact, setCompact] = createSignal(false);
  const [overflowOpen, setOverflowOpen] = createSignal(false);
  let rootRef: HTMLDivElement | undefined;
  let overflowRef: HTMLDivElement | undefined;
  let overflowTriggerRef: HTMLButtonElement | undefined;

  const visibleGroups = createMemo(() =>
    visibleWorkspaceToolbarGroups(settingsStore.state.workspaceToolbarConfig),
  );

  // Priority-based overflow: groups later in this list collapse first when
  // the container is too narrow to show every enabled group inline.
  const priorityOrder: WorkspaceToolbarGroupId[] = [
    "split",
    "controlLayout",
    "density",
    "controlVisibility",
    "newTabOrganization",
  ];

  const inlineGroups = createMemo(() => {
    const visible = new Set(visibleGroups());
    if (!compact()) {
      return priorityOrder.filter((id) => visible.has(id));
    }
    // In compact mode keep only the highest-priority group inline; the rest
    // move to the overflow menu.
    const first = priorityOrder.find((id) => visible.has(id));
    return first ? [first] : [];
  });

  const overflowGroups = createMemo(() => {
    const inline = new Set(inlineGroups());
    return priorityOrder.filter(
      (id) => visibleGroups().includes(id) && !inline.has(id),
    );
  });

  const closeOverflow = (restoreFocus = false) => {
    setOverflowOpen(false);
    if (restoreFocus) overflowTriggerRef?.focus({ preventScroll: true });
  };

  onMount(() => {
    const updateCompact = () => {
      const width = rootRef?.clientWidth ?? 0;
      setCompact(width > 0 && width < 640);
    };
    const resizeObserver = new ResizeObserver(updateCompact);
    if (rootRef) resizeObserver.observe(rootRef);
    updateCompact();

    const handleWindowClick = (event: MouseEvent) => {
      if (
        overflowOpen() &&
        overflowRef &&
        !overflowRef.contains(event.target as Node)
      ) {
        closeOverflow();
      }
    };
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && overflowOpen()) {
        event.preventDefault();
        closeOverflow(true);
      }
    };
    window.addEventListener("click", handleWindowClick);
    window.addEventListener("keydown", handleWindowKeyDown, true);
    onCleanup(() => {
      resizeObserver.disconnect();
      window.removeEventListener("click", handleWindowClick);
      window.removeEventListener("keydown", handleWindowKeyDown, true);
    });
  });

  function renderGroup(groupId: WorkspaceToolbarGroupId): JSX.Element {
    if (groupId === "controlLayout") {
      return (
        <div
          class="workspace-toolbar-group"
          role="group"
          aria-label={GROUP_LABELS.controlLayout}
        >
          <span class="workspace-toolbar-group-label">Layout</span>
          <Select
            class="workspace-toolbar-select"
            ariaLabel="File lister control layout"
            value={settingsStore.state.listerControlLayout}
            options={LAYOUT_OPTIONS}
            onChange={(value) =>
              settingsStore.setListerControlLayout(value as ListerControlLayout)
            }
          />
        </div>
      );
    }
    if (groupId === "controlVisibility") {
      return (
        <div
          class="workspace-toolbar-group"
          role="group"
          aria-label={GROUP_LABELS.controlVisibility}
        >
          <span class="workspace-toolbar-group-label">Visibility</span>
          <Select
            class="workspace-toolbar-select"
            ariaLabel="File lister control visibility"
            value={settingsStore.state.listerControlVisibility}
            options={VISIBILITY_OPTIONS}
            onChange={(value) =>
              settingsStore.setListerControlVisibility(
                value as ListerControlVisibility,
              )
            }
          />
        </div>
      );
    }
    if (groupId === "newTabOrganization") {
      return (
        <div
          class="workspace-toolbar-group"
          role="group"
          aria-label="New-tab organization default"
        >
          <span
            class="workspace-toolbar-group-label"
            title="Applies only to tabs opened after this changes; existing tabs keep their own organization."
          >
            New tabs
          </span>
          <Select
            class="workspace-toolbar-select"
            ariaLabel="New-tab organization default"
            value={settingsStore.state.newTabItemSeparation}
            options={ORGANIZATION_OPTIONS}
            onChange={(value) =>
              settingsStore.setNewTabItemSeparation(value as ListerItemSeparation)
            }
          />
        </div>
      );
    }
    if (groupId === "density") {
      return (
        <div
          class="workspace-toolbar-group"
          role="group"
          aria-label={GROUP_LABELS.density}
        >
          <span class="workspace-toolbar-group-label">Density</span>
          <Select
            class="workspace-toolbar-select"
            ariaLabel="Row density"
            value={settingsStore.state.density}
            options={DENSITY_OPTIONS}
            onChange={(value) => settingsStore.setDensity(value as DensityPreset)}
          />
        </div>
      );
    }
    // split
    return (
      <div class="workspace-toolbar-group workspace-toolbar-split" role="group" aria-label="Split view">
        <button
          type="button"
          class="workspace-toolbar-split-btn"
          classList={{ "is-active": paneStore.state.orientation === "vertical" }}
          aria-pressed={paneStore.state.orientation === "vertical"}
          title="Split vertically"
          aria-label="Split vertically"
          onClick={() =>
            paneStore.state.orientation === "vertical"
              ? paneStore.closeSplit()
              : paneStore.splitVertical(explorerStore.state.selectedPath)
          }
        >
          <ProductIcon icon="split-horizontal" />
        </button>
        <button
          type="button"
          class="workspace-toolbar-split-btn"
          classList={{ "is-active": paneStore.state.orientation === "horizontal" }}
          aria-pressed={paneStore.state.orientation === "horizontal"}
          title="Split horizontally"
          aria-label="Split horizontally"
          onClick={() =>
            paneStore.state.orientation === "horizontal"
              ? paneStore.closeSplit()
              : paneStore.splitHorizontal(explorerStore.state.selectedPath)
          }
        >
          <ProductIcon icon="split-vertical" />
        </button>
      </div>
    );
  }

  return (
    <Show when={visibleGroups().length > 0}>
      <div
        ref={rootRef}
        class="workspace-toolbar"
        role="toolbar"
        aria-label="Workspace display controls"
      >
        <For each={inlineGroups()}>{(groupId) => renderGroup(groupId)}</For>
        <Show when={overflowGroups().length > 0}>
          <div class="workspace-toolbar-overflow" ref={overflowRef}>
            <button
              type="button"
              ref={overflowTriggerRef}
              class="workspace-toolbar-overflow-btn"
              aria-haspopup="true"
              aria-expanded={overflowOpen()}
              aria-label="More workspace display controls"
              title="More workspace display controls"
              onClick={(event) => {
                event.stopPropagation();
                setOverflowOpen((open) => !open);
              }}
            >
              <ProductIcon icon="chevron-down" />
            </button>
            <Show when={overflowOpen()}>
              <div
                class="workspace-toolbar-overflow-panel"
                role="group"
                aria-label="Additional workspace display controls"
                onClick={(event) => event.stopPropagation()}
              >
                <For each={overflowGroups()}>{(groupId) => renderGroup(groupId)}</For>
              </div>
            </Show>
          </div>
        </Show>
      </div>
    </Show>
  );
}
