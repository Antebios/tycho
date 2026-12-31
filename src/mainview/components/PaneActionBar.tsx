import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { fileOperationActivity } from "../state/fileOperationActivity";
import { commandRegistry } from "../state/commandRegistry";
import { folderComparisonStore } from "../state/folderComparisonStore";
import { paneKeyActions } from "../state/paneKeyActions";
import { paneCommandHandlers } from "../state/paneCommandHandlers";
import { editor } from "../state/toolbarEditorState";
import { getPathLeaf } from "../utils/fileListViewHelpers";
import type { MainToolbarButtonItem, MainToolbarItem } from "../utils/mainToolbarConfigHelpers";
import {dispatchToolbar, unavailable} from "../utils/toolbarActions";
import { buttonDisplay, buttonTitle } from "../utils/toolbarLayout";
import { MainToolbarMenu } from "./MainToolbarMenu";
import { ProductIcon, ToolbarIcon } from "./ProductIcon";

const BUTTON = 28;
const SEPARATOR = 9;
const GAP = 2;
/** Padding at both ends plus the More button. */
const RESERVED = 8 + BUTTON + GAP;

type Direction = "forward" | "back";

const DIRECTIONS: Record<string, Direction> = {
  "panes.copyForward": "forward",
  "panes.copyBack": "back",
  "panes.moveForward": "forward",
  "panes.moveBack": "back",
};

const CUSTOMIZE_ITEM: MainToolbarButtonItem = {
  kind: "button",
  id: "pane-action-bar.customize",
  label: "Customize…",
  icon: "settings-gear",
  enabled: true,
  action: { kind: "tychoCommand", commandId: "panes.customizeActionBar" },
};

function commandId(item: MainToolbarItem): string | null {
  return item.kind === "button" && "commandId" in item.action ? item.action.commandId : null;
}

/**
 * Pane Action Bar (Alpha UX R22, render 06): a toolbar between split panes.
 * A column between side-by-side panes and a row between stacked ones; arrow
 * buttons always act left to right (top to bottom) or back, whatever pane
 * has focus. Pressing any gap between buttons resizes the panes.
 */
export function PaneActionBar(props: {
  orientation: "vertical" | "horizontal";
  onResizeStart: (event: MouseEvent) => void;
}): JSX.Element {
  let barRef: HTMLDivElement | undefined;
  let moreRef: HTMLButtonElement | undefined;
  const [length, setLength] = createSignal(0);
  const [menu, setMenu] = createSignal<{ items: MainToolbarItem[]; anchor: HTMLElement; label: string } | null>(null);
  /** Roving tab stop: the last focused button, else the first enabled one. */
  const [tabStop, setTabStop] = createSignal<number | null>(null);
  const [hovered, setHovered] = createSignal<MainToolbarButtonItem>();
  const [focused, setFocused] = createSignal<MainToolbarButtonItem>();

  onMount(() => {
    if (!barRef || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      setLength(props.orientation === "vertical" ? entry.contentRect.height : entry.contentRect.width);
    });
    observer.observe(barRef);
    onCleanup(() => observer.disconnect());
  });

  const config = () => editor.live("paneActionBar");
  const customizing = () => editor.mode()==="customize";
  const showLabels = () => props.orientation === "horizontal" && config().displayMode === "iconAndLabel";
  const display = (item: MainToolbarButtonItem) => buttonDisplay(item, showLabels(), props.orientation==="vertical");
  const isVisible = (item: MainToolbarItem) => {
    const id = commandId(item);
    return customizing() || !id || (item.kind==="button" && item.bindings?.length) || (commandRegistry.get(id)?.visible?.() ?? true);
  };

  /** Items that fit, and the rest for the More menu. */
  const layout = createMemo(() => {
    const items = config().items.filter(isVisible);
    const available = length() > 0 ? length() - RESERVED : Number.POSITIVE_INFINITY;
    const size = (item: MainToolbarItem) =>
      item.kind === "separator"
        ? SEPARATOR
        : (item.kind==="button" ? display(item)!=="iconOnly" : showLabels())
          ? BUTTON + 8 + Math.min(item.label.length * 7, 200)
          : BUTTON;
    let used = 0;
    let fit = 0;
    for (const item of items) {
      const next = used + size(item) + GAP;
      if (next > available) break;
      used = next;
      fit += 1;
    }
    const shown = items.slice(0, fit);
    while (shown.length > 0 && shown[shown.length - 1].kind === "separator") shown.pop();
    const overflow = items.slice(fit).filter((item, index, rest) => item.kind !== "separator" || index > 0 && index < rest.length - 1);
    return { shown, overflow };
  });

  const arrow = (direction: Direction) =>
    props.orientation === "vertical"
      ? direction === "forward" ? "arrow-right" : "arrow-left"
      : direction === "forward" ? "arrow-down" : "arrow-up";
  const arrowText = (direction: Direction) =>
    props.orientation === "vertical"
      ? direction === "forward" ? "→" : "←"
      : direction === "forward" ? "↓" : "↑";

  const availability = (item: MainToolbarButtonItem): { disabled: boolean; reason?: string } => {
    if (customizing()) return {disabled:false};
    if (!item.enabled) return { disabled: true, reason: "Disabled in Pane Action Bar settings." };
    const reason = unavailable(item.action);
    return {disabled:Boolean(reason && !item.bindings?.length),reason};
  };

  /** "Copy 2 items to ui-review →", or the label with its shortcut. */
  const tooltip = (item: MainToolbarButtonItem): string => {
    const id = commandId(item);
    const direction = id ? DIRECTIONS[id] : undefined;
    const shortcut = item.shortcut ?? (id ? commandRegistry.get(id)?.keybinding : undefined);
    const suffix = shortcut ? ` (${shortcut})` : "";
    if (direction && id) {
      const source = direction === "forward" ? "primary" : "secondary";
      const target = paneCommandHandlers.handlers()?.paneDirectory(direction === "forward" ? "secondary" : "primary");
      const count = paneKeyActions.forPane(source)?.selectedEntries().length ?? 0;
      const verb = id.startsWith("panes.copy") ? "Copy" : "Move";
      const folder = target ? getPathLeaf(target) || target : "the other pane";
      return count > 0
        ? `${verb} ${count} ${count === 1 ? "item" : "items"} to ${folder} ${arrowText(direction)}${suffix}`
        : `${verb} ${arrowText(direction)}: select items in the ${direction === "forward" ? (props.orientation === "vertical" ? "left" : "top") : (props.orientation === "vertical" ? "right" : "bottom")} pane${suffix}`;
    }
    const reason = availability(item).reason;
    return buttonTitle(item, reason, reason ? undefined : shortcut);
  };

  createEffect(() => {
    const item = hovered() ?? focused();
    const direction = item && DIRECTIONS[commandId(item) ?? ""];
    const hint = item && direction && layout().shown.includes(item) ? tooltip(item) : "";
    fileOperationActivity.setTransferHint(hint);
  });
  onCleanup(() => fileOperationActivity.setTransferHint(""));

  const run = (item: MainToolbarButtonItem, event: MouseEvent) => {
    if (customizing()) editor.begin("paneActionBar","quick",item.id);
    else dispatchToolbar("paneActionBar",item,event);
  };

  const buttons = () =>
    Array.from(barRef?.querySelectorAll<HTMLButtonElement>(".pane-action-bar-btn:not(:disabled)") ?? []);

  const handleKeyDown = (event: KeyboardEvent) => {
    const next = props.orientation === "vertical" ? "ArrowDown" : "ArrowRight";
    const previous = props.orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
    if (![next, previous, "Home", "End"].includes(event.key)) return;
    // Arrow keys must not reach the pane's cursor handler.
    event.preventDefault();
    event.stopPropagation();
    const list = buttons();
    if (list.length === 0) return;
    const current = list.indexOf(document.activeElement as HTMLButtonElement);
    const index =
      event.key === "Home" ? 0
        : event.key === "End" ? list.length - 1
          : event.key === next ? (current + 1) % list.length
            : (current - 1 + list.length) % list.length;
    list[index]?.focus();
  };

  const enabledAt = (index: number) => {
    const item = layout().shown[index];
    return item?.kind === "menu" ? item.enabled : item?.kind === "button" && !availability(item).disabled;
  };
  // A remembered stop that became disabled cannot take focus; fall back so Tab still reaches the bar.
  const currentTabStop = () => {
    const stored = tabStop();
    return stored !== null && enabledAt(stored) ? stored : layout().shown.findIndex((_, index) => enabledAt(index));
  };
  const isTabStop = (index: number) => currentTabStop() === index;

  return (
    <div
      ref={barRef}
      class="pane-action-bar"
      classList={{ vertical: props.orientation === "vertical", horizontal: props.orientation === "horizontal" }}
      role="toolbar"
      aria-label="Pane actions"
      data-tool-surface="paneActionBar"
      aria-orientation={props.orientation === "vertical" ? "vertical" : "horizontal"}
      onMouseDown={(event) => {
        if (event.button===0 && !(event.target as Element).closest(customizing()?"button, [data-toolbar-item-id]":"button")) props.onResizeStart(event);
      }}
      onKeyDown={handleKeyDown}
    >
      <For each={layout().shown}>
        {(item, index) => {
          if (item.kind === "separator") return <span data-toolbar-item-id={item.id} class="pane-action-bar-separator" role="separator" />;
          if (item.kind === "menu") {
            let trigger: HTMLButtonElement | undefined;
            return (
              <button
                ref={trigger}
                type="button"
                class="pane-action-bar-btn main-toolbar-menu-trigger"
                data-toolbar-item-id={item.id}
                disabled={!customizing() && !item.enabled}
                title={item.label}
                aria-label={item.label}
                aria-haspopup="menu"
                tabIndex={isTabStop(index()) ? 0 : -1}
                onFocus={() => setTabStop(index())}
                onClick={() => trigger && setMenu({ items: item.children, anchor: trigger, label: item.label })}
              >
                <ToolbarIcon icon={item.icon} />
                <Show when={showLabels()}><span class="pane-action-bar-label">{item.label}</span></Show>
              </button>
            );
          }
          const direction = () => DIRECTIONS[commandId(item) ?? ""];
          return (
            <button
              type="button"
              class="pane-action-bar-btn"
              data-command={commandId(item) ?? undefined}
              data-toolbar-item-id={item.id}
              classList={{
                "is-active":
                  commandId(item) === "panes.compareFolders" && folderComparisonStore.result() !== null,
              }}
              disabled={availability(item).disabled}
              title={item.tooltip && direction() ? `${item.tooltip} · ${tooltip(item)}` : tooltip(item)}
              aria-label={direction() ? tooltip(item) : item.label}
              aria-description={availability(item).reason ?? item.tooltip}
              tabIndex={isTabStop(index()) ? 0 : -1}
              onMouseEnter={() => setHovered(item)}
              onMouseLeave={() => setHovered(undefined)}
              onFocus={() => {
                setTabStop(index());
                setFocused(item);
              }}
              onBlur={() => setFocused(undefined)}
              onClick={(event) => run(item, event)}
              onAuxClick={(event)=>{if(event.button===1) run(item,event);}}
            >
              <Show when={display(item)!=="textOnly"}><ToolbarIcon icon={item.icon} /></Show>
              <Show when={direction()}>
                {(value) => (
                  <span class="pane-action-bar-direction" aria-hidden="true">
                    <ProductIcon icon={arrow(value())} size={10} />
                  </span>
                )}
              </Show>
              <Show when={display(item)!=="iconOnly"}><span class="pane-action-bar-label">{item.label}</span></Show>
            </button>
          );
        }}
      </For>
      <span class="pane-action-bar-spacer" />
      <button
        ref={moreRef}
        type="button"
        class="pane-action-bar-btn main-toolbar-menu-trigger"
        title="More pane actions"
        aria-label="More pane actions"
        aria-haspopup="menu"
        tabIndex={currentTabStop() === -1 ? 0 : -1}
        onClick={() =>
          moreRef &&
          setMenu({
            items: [...layout().overflow, ...(layout().overflow.length > 0 ? [{ kind: "separator" as const, id: "pane-action-bar.more-separator" }] : []), CUSTOMIZE_ITEM],
            anchor: moreRef,
            label: "More pane actions",
          })
        }
      >
        <ProductIcon icon="ellipsis" />
      </button>
      <Show when={menu()}>
        {(current) => (
          <MainToolbarMenu
            items={current().items}
            anchor={current().anchor}
            label={current().label}
            onClose={(restoreFocus) => {
              const anchor = current().anchor;
              setMenu(null);
              if (restoreFocus) anchor.focus();
            }}
            surface="paneActionBar"
          />
        )}
      </Show>
    </div>
  );
}
