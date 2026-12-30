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
import { ProductIcon, ToolbarIcon } from "./ProductIcon";
import { editor } from "../state/toolbarEditorState";
import { dispatchToolbar, unavailable } from "../utils/toolbarActions";
import type { MainToolbarItem } from "../utils/mainToolbarConfigHelpers";
import { MainToolbarMenu } from "./MainToolbarMenu";
import { Select } from "./Select";
import {
  WORKSPACE_TOOLBAR_GROUPS,
  workspaceGroup,
  workspaceLayout,
  createDefaultWorkspaceToolbarConfig,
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

  const row = () => presentation()==="row";
  const customizing = () => row() && editor.mode()==="customize";
  const config = createMemo(()=>editor.live("workspaceToolbar"));
  const [menu,setMenu] = createSignal<{anchor:HTMLElement;items:MainToolbarItem[];label:string}>();
  const [fit,setFit] = createSignal(0);
  const visibleGroups = createMemo(() => {
    if (!row()) {
      const groups = workspaceLayout(createDefaultWorkspaceToolbarConfig()).items;
      return WORKSPACE_TOOLBAR_GROUPS.map(group=>groups.find(item=>workspaceGroup(item)===group.id)!);
    }
    return config().items.filter(item=>customizing() || item.kind==="separator" || item.enabled);
  });
  const inlineGroups = () => compact() ? visibleGroups().slice(0,fit()) : visibleGroups();
  const overflowGroups = () => compact() ? visibleGroups().slice(fit()) : [];

  const closeOverflow = (restoreFocus = false) => {
    setOverflowOpen(false);
    if (restoreFocus) overflowTriggerRef?.focus({ preventScroll: true });
  };

  const updateCompact = () => {
    if (!rootRef || presentation() === "popover") return;
    if (!compact()) {
      const groups = Array.from(
        rootRef.querySelectorAll<HTMLElement>(":scope > [data-toolbar-item-id]"),
      );
      const gap = Number.parseFloat(getComputedStyle(rootRef).columnGap) || 0;
      expandedWidth = groups.reduce(
        (sum, group) => sum + group.getBoundingClientRect().width,
        0,
      )
        + Math.max(0, groups.length - 1) * gap;
      let width=36;
      let count=0;
      for (const group of groups) {
        width+=group.getBoundingClientRect().width + gap;
        if (width>rootRef.clientWidth) break;
        count++;
      }
      setFit(visibleGroups().every(workspaceGroup) ? Math.min(count,1) : count);
    }
    setCompact(rootRef.clientWidth < expandedWidth);
  };

  createEffect(
    on(
      () => [
        visibleGroups(),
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
      setCompact(false);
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

  function renderEntry(item: MainToolbarItem): JSX.Element {
    const group = workspaceGroup(item);
    if (group && !row()) return renderGroup(group);
    if (item.kind==="separator") return <span data-toolbar-item-id={item.id} class="main-toolbar-separator" role="separator"/>;
    if (group) return <div class="workspace-toolbar-slot" data-toolbar-item-id={item.id}>
      <Show when={!customizing()} fallback={<button type="button" class="settings-dialog-btn" onClick={()=>editor.begin("workspaceToolbar","quick",item.id)}>{item.label}</button>}>
        {renderGroup(group)}
      </Show>
    </div>;
    const reason = () => item.kind==="button" ? unavailable(item.action) : undefined;
    return <button type="button" class="main-toolbar-btn workspace-action" data-toolbar-item-id={item.id}
      aria-label={item.label} title={reason() ?? item.label}
      aria-haspopup={item.kind==="menu"?"menu":undefined}
      disabled={!customizing() && item.kind==="button" && Boolean(reason() && !item.bindings?.length)}
      onClick={event=>{
        if (item.kind==="menu") setMenu({anchor:event.currentTarget,items:item.children,label:item.label});
        else if (customizing()) editor.begin("workspaceToolbar","quick",item.id);
        else {dispatchToolbar("workspaceToolbar",item,event);closeOverflow();}
      }}
      onAuxClick={event=>{if (event.button===1 && item.kind==="button") dispatchToolbar("workspaceToolbar",item,event);}}>
      <ToolbarIcon icon={item.icon}/>
      <Show when={config().displayMode==="iconAndLabel"}><span class="main-toolbar-btn-label">{item.label}</span></Show>
      <Show when={item.kind==="menu"}><ProductIcon icon="chevron-down"/></Show>
    </button>;
  }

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
    <Show when={!row() || config().enabled}>
      <div
        ref={rootRef}
        class="workspace-toolbar"
        data-tool-surface={row() ? "workspaceToolbar":undefined}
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
        <For each={inlineGroups()}>{renderEntry}</For>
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
                  data-tool-surface="workspaceToolbar"
                  style={overflowStyle()}
                  role="group"
                  aria-label="Additional workspace display controls"
                  onClick={(event) => event.stopPropagation()}
                >
                  <For each={overflowGroups()}>{renderEntry}</For>
                </div>
              </Portal>
            </Show>
            <Show when={menu()}>{current=>
              <MainToolbarMenu surface="workspaceToolbar" {...current()} onClose={restore=>{
                const anchor=current().anchor;
                setMenu(undefined);
                if(restore) anchor.focus();
                else closeOverflow();
              }}/>
            }</Show>
          </div>
        </Show>
      </div>
    </Show>
  );
}
