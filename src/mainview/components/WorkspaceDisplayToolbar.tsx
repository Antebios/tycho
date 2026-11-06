import {
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import type { JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { settingsStore } from "../state/settingsStore";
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

interface WorkspaceDisplayToolbarProps {
  presentation?: "row" | "popover";
}

/**
 * Shell-level toolbar shown above both File Listers (replaces the decorative
 * "Workspace" panel header) or as the Layout popover's shared controls.
 */
export function WorkspaceDisplayToolbar(
  props: WorkspaceDisplayToolbarProps,
): JSX.Element {
  const presentation = () => props.presentation ?? "row";
  const [compact, setCompact] = createSignal(false);
  const [overflowOpen, setOverflowOpen] = createSignal(false);
  const [overflowStyle, setOverflowStyle] = createSignal<JSX.CSSProperties>({});
  let rootRef: HTMLDivElement | undefined;
  let overflowRef: HTMLDivElement | undefined;
  let overflowPanelRef: HTMLDivElement | undefined;
  let overflowTriggerRef: HTMLButtonElement | undefined;
  // Keep the full width while compact so the reduced row cannot expand itself.
  let expandedWidth = 0;

  const visibleGroups = createMemo(() =>
    presentation() === "popover"
      ? WORKSPACE_TOOLBAR_GROUPS.map((group) => group.id)
      : visibleWorkspaceToolbarGroups(settingsStore.state.workspaceToolbarConfig),
  );

  // Priority-based overflow: groups later in this list collapse first when
  // the container is too narrow to show every enabled group inline.
  const priorityOrder: WorkspaceToolbarGroupId[] = [
    "density",
    "controlLayout",
    "controlVisibility",
    "newTabOrganization",
  ];

  const inlineGroups = createMemo(() => {
    if (presentation() === "popover") return visibleGroups();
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

  const updateCompact = () => {
    if (!rootRef || presentation() === "popover") return;
    if (!compact()) {
      const groups = Array.from(
        rootRef.querySelectorAll<HTMLElement>(":scope > .workspace-toolbar-group"),
      );
      const gap = Number.parseFloat(getComputedStyle(rootRef).columnGap) || 0;
      expandedWidth = groups.reduce(
        (sum, group) => sum + group.getBoundingClientRect().width,
        0,
      )
        + Math.max(0, groups.length - 1) * gap;
    }
    setCompact(rootRef.clientWidth < expandedWidth);
  };

  createEffect(
    on(
      () => [
        visibleGroups().join("|"),
        settingsStore.state.density,
        settingsStore.state.listerControlLayout,
        settingsStore.state.listerControlVisibility,
        settingsStore.state.newTabItemSeparation,
      ],
      () => queueMicrotask(() => {
        setCompact(false);
        updateCompact();
      }),
    ),
  );

  onMount(() => {
    const resizeObserver = new ResizeObserver(() => {
      updateCompact();
      closeOverflow();
    });
    if (rootRef) resizeObserver.observe(rootRef);
    updateCompact();

    const handleWindowClick = (event: MouseEvent) => {
      if (
        overflowOpen() &&
        overflowRef &&
        !overflowRef.contains(event.target as Node) &&
        !overflowPanelRef?.contains(event.target as Node)
      ) {
        closeOverflow();
      }
    };
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && overflowOpen()) {
        event.preventDefault();
        closeOverflow(true);
      }
    };
    window.addEventListener("click", handleWindowClick);
    window.addEventListener("keydown", handleWindowKeyDown);
    const closeOnViewportChange = (event: Event) => {
      if (
        event.type === "resize" ||
        (rootRef && event.target instanceof Node && event.target.contains(rootRef))
      ) {
        closeOverflow();
      }
    };
    window.addEventListener("resize", closeOnViewportChange);
    window.addEventListener("scroll", closeOnViewportChange, true);
    onCleanup(() => {
      resizeObserver.disconnect();
      window.removeEventListener("click", handleWindowClick);
      window.removeEventListener("keydown", handleWindowKeyDown);
      window.removeEventListener("resize", closeOnViewportChange);
      window.removeEventListener("scroll", closeOnViewportChange, true);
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
    return null;
  }

  return (
    <Show when={presentation() === "popover" || visibleGroups().length > 0}>
      <div
        ref={rootRef}
        class="workspace-toolbar"
        classList={{
          "workspace-toolbar-popover-controls": presentation() === "popover",
        }}
        role="toolbar"
        aria-label={
          presentation() === "popover"
            ? "Layout settings"
            : "Workspace display controls"
        }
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
                const bounds = event.currentTarget.getBoundingClientRect();
                setOverflowStyle({
                  top: `${bounds.bottom + 4}px`,
                  right: `${Math.max(4, window.innerWidth - bounds.right)}px`,
                  "max-width": `${window.innerWidth - 8}px`,
                  "max-height": `${Math.max(0, window.innerHeight - bounds.bottom - 8)}px`,
                });
                setOverflowOpen((open) => !open);
                if (overflowOpen()) {
                  queueMicrotask(() =>
                    overflowPanelRef?.querySelector("button")?.focus(),
                  );
                }
              }}
            >
              <ProductIcon icon="chevron-down" />
            </button>
            <Show when={overflowOpen()}>
              <Portal>
                <div
                  ref={overflowPanelRef}
                  class="workspace-toolbar-overflow-panel"
                  style={overflowStyle()}
                  role="group"
                  aria-label="Additional workspace display controls"
                  onClick={(event) => event.stopPropagation()}
                >
                  <For each={overflowGroups()}>{(groupId) => renderGroup(groupId)}</For>
                </div>
              </Portal>
            </Show>
          </div>
        </Show>
      </div>
    </Show>
  );
}
