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
import { buttonDisplay, buttonTitle } from "../utils/toolbarLayout";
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
  const iconsOnly = () => row() && config().displayMode === "iconOnly";
  const [menu,setMenu] = createSignal<{anchor:HTMLElement;items:MainToolbarItem[];label:string;id:string}>();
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
    setMenu(undefined);
    setOverflowOpen(false);
    if (restoreFocus) overflowTriggerRef?.focus({ preventScroll: true });
  };
  createEffect(on(config, () => setMenu(undefined), { defer: true }));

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
      if (event.key === "Escape" && !event.defaultPrevented && overflowOpen() && !menu()) {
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
      <Show when={!customizing()} fallback={
        <button type="button" class="settings-dialog-btn" aria-label={item.label} title={item.label}
          onClick={() => editor.begin("workspaceToolbar", "quick", item.id)}>
          <ToolbarIcon icon={item.icon} />
          <Show when={!iconsOnly()}>{item.label}</Show>
        </button>
      }>
        {renderGroup(group)}
      </Show>
    </div>;
    const reason = () => item.kind==="button" ? unavailable(item.action) : undefined;
    const display = () => buttonDisplay(item, !iconsOnly());
    return <button type="button" class="main-toolbar-btn workspace-action" data-toolbar-item-id={item.id}
      classList={{"main-toolbar-menu-trigger":item.kind==="menu"}}
      aria-label={item.label} title={item.kind==="button" ? buttonTitle(item, reason()) : item.label}
      aria-description={reason() ?? (item.kind==="button" ? item.tooltip : undefined)}
      aria-haspopup={item.kind==="menu"?"menu":undefined}
      aria-expanded={item.kind==="menu" ? menu()?.id===item.id : undefined}
      disabled={!customizing() && item.kind==="button" && Boolean(reason() && !item.bindings?.length)}
      onClick={event=>{
        if (item.kind==="menu") {
          if (overflowOpen() && !overflowPanelRef?.contains(event.currentTarget)) closeOverflow();
          setMenu(menu()?.id===item.id ? undefined :
            {anchor:event.currentTarget,items:item.children,label:item.label,id:item.id});
        }
        else if (customizing()) editor.begin("workspaceToolbar","quick",item.id);
        else {dispatchToolbar("workspaceToolbar",item,event);closeOverflow();}
      }}
      onAuxClick={event=>{if (event.button===1 && item.kind==="button") dispatchToolbar("workspaceToolbar",item,event);}}>
      <Show when={display() !== "textOnly"}><ToolbarIcon icon={item.icon}/></Show>
      <Show when={display() !== "iconOnly"}><span class="main-toolbar-btn-label">{item.label}</span></Show>
      <Show when={item.kind==="menu"}><ProductIcon icon="chevron-down"/></Show>
    </button>;
  }

  function renderGroup(groupId: WorkspaceToolbarGroupId): JSX.Element {
    const group = WORKSPACE_TOOLBAR_GROUPS.find(entry => entry.id === groupId)!;
    const control = {
      controlLayout: {
        label: "Layout", name: "File lister control layout", options: LAYOUT_OPTIONS,
        value: () => settingsStore.state.listerControlLayout,
        change: (value: string) => settingsStore.setListerControlLayout(value as ListerControlLayout),
      },
      controlVisibility: {
        label: "Visibility", name: "File lister control visibility", options: VISIBILITY_OPTIONS,
        value: () => settingsStore.state.listerControlVisibility,
        change: (value: string) => settingsStore.setListerControlVisibility(value as ListerControlVisibility),
      },
      newTabOrganization: {
        label: "New tabs", name: "New-tab organization default", options: ORGANIZATION_OPTIONS,
        value: () => settingsStore.state.newTabItemSeparation,
        change: (value: string) => settingsStore.setNewTabItemSeparation(value as ListerItemSeparation),
      },
      density: {
        label: "Density", name: "Row density", options: DENSITY_OPTIONS,
        value: () => settingsStore.state.density,
        change: (value: string) => settingsStore.setDensity(value as DensityPreset),
      },
    }[groupId];
    return (
      <div class="workspace-toolbar-group" role="group"
        aria-label={groupId === "newTabOrganization" ? control.name : group.label}>
        <Show when={!iconsOnly()}>
          <Show when={row()}><ProductIcon icon={group.icon} /></Show>
          <span
            class="workspace-toolbar-group-label"
            title={groupId === "newTabOrganization"
              ? "Applies only to tabs opened after this changes; existing tabs keep their own organization."
              : undefined}
          >
            {control.label}
          </span>
        </Show>
        <Select
          class={iconsOnly() ? "workspace-toolbar-icon-select" : "workspace-toolbar-select"}
          triggerIcon={iconsOnly() ? group.icon : undefined}
          ariaLabel={control.name}
          value={control.value()}
          options={control.options}
          onChange={control.change}
        />
      </div>
    );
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
          </div>
        </Show>
        <Show when={menu()} keyed>{current =>
          <MainToolbarMenu surface="workspaceToolbar" items={current.items} anchor={current.anchor}
            label={current.label} onClose={restore => {
              setMenu(undefined);
              if (restore) current.anchor.focus({ preventScroll: true });
              else closeOverflow();
            }}/>
        }</Show>
      </div>
    </Show>
  );
}
