import { For, Show, createEffect, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { commandRegistry } from "../state/commandRegistry";
import type { MainToolbarItem } from "../utils/mainToolbarConfigHelpers";
import type { ToolbarSurface } from "../../types/tauri.types";
import { dispatchToolbar, unavailable } from "../utils/toolbarActions";
import { buttonTitle } from "../utils/toolbarLayout";
import { editor } from "../state/toolbarEditorState";
import { ProductIcon, ToolbarIcon } from "./ProductIcon";

interface MainToolbarMenuProps {
  items: MainToolbarItem[];
  anchor: HTMLElement;
  label: string;
  onClose: (restoreFocus: boolean) => void;
  onBack?: () => void;
  surface: ToolbarSurface;
}

interface MainToolbarMenuPanelProps extends MainToolbarMenuProps {
  parentAnchor?: HTMLElement;
}

interface ItemAvailability {
  disabled: boolean;
  reason?: string;
}

function itemAvailability(item: MainToolbarItem): ItemAvailability {
  if (item.kind === "separator") return { disabled: true };
  if (editor.mode()==="customize") return {disabled:false};
  if (!item.enabled) return { disabled: true, reason: "Disabled in toolbar settings." };
  if (item.kind === "menu") return { disabled: false };
  const reason = unavailable(item.action);
  return {disabled:Boolean(reason && !item.bindings?.length),reason};
}

function menuPosition(anchor: HTMLElement, nested: boolean): JSX.CSSProperties {
  const bounds = anchor.getBoundingClientRect();
  const estimatedWidth = 240;
  const left = nested
    ? bounds.right + estimatedWidth <= window.innerWidth
      ? bounds.right
      : Math.max(4, bounds.left - estimatedWidth)
    : Math.min(bounds.left, Math.max(4, window.innerWidth - estimatedWidth - 4));
  const top = nested
    ? Math.min(bounds.top, Math.max(4, window.innerHeight - 320))
    : Math.min(bounds.bottom + 4, Math.max(4, window.innerHeight - 320));
  return { left: `${left}px`, top: `${top}px` };
}

function MainToolbarMenuPanel(props: MainToolbarMenuPanelProps): JSX.Element {
  const [expandedMenuId, setExpandedMenuId] = createSignal<string | null>(null);
  let panelRef: HTMLDivElement | undefined;
  const itemRefs = new Map<string, HTMLButtonElement>();

  const focusableItems = () => props.items.filter((item) => item.kind !== "separator");

  const focusAt = (index: number) => {
    const items = focusableItems();
    if (items.length === 0) return;
    const normalized = ((index % items.length) + items.length) % items.length;
    itemRefs.get(items[normalized].id)?.focus({ preventScroll: true });
  };

  const focusedIndex = () => {
    const activeId = document.activeElement?.getAttribute("data-toolbar-menu-id");
    return focusableItems().findIndex((item) => item.id === activeId);
  };

  const invoke = (item: MainToolbarItem, event?: MouseEvent) => {
    const availability = itemAvailability(item);
    if (availability.disabled || item.kind === "separator") return;
    if (item.kind === "menu") {
      setExpandedMenuId(item.id);
      return;
    }
    if (editor.mode()==="customize") editor.begin(props.surface,"quick",item.id);
    else dispatchToolbar(props.surface,item,event);
    props.onClose(false);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "Home", "End", "ArrowRight", "ArrowLeft", "Escape", "Tab"].includes(event.key)) {
      event.stopPropagation();
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusAt(focusedIndex() + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusAt(focusedIndex() - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusAt(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusAt(-1);
    } else if (event.key === "ArrowRight") {
      const item = focusableItems()[focusedIndex()];
      if (item?.kind === "menu" && !itemAvailability(item).disabled) {
        event.preventDefault();
        setExpandedMenuId(item.id);
      }
    } else if (event.key === "ArrowLeft" && props.onBack) {
      event.preventDefault();
      props.onBack();
    } else if (event.key === "Escape") {
      event.preventDefault();
      props.onClose(true);
    } else if (event.key === "Tab") {
      props.onClose(false);
    }
  };

  onMount(() => focusAt(0));

  return (
    <div
      ref={panelRef}
      class="main-toolbar-menu"
      data-tool-surface={props.surface}
      role="menu"
      aria-label={props.label}
      style={menuPosition(props.anchor, Boolean(props.parentAnchor))}
      onKeyDown={handleKeyDown}
      onClick={(event) => event.stopPropagation()}
    >
      <For
        each={props.items}
        fallback={<div class="main-toolbar-menu-empty">No actions available</div>}
      >
        {(item) => {
          if (item.kind === "separator") {
            return <div class="main-toolbar-menu-separator" data-toolbar-item-id={item.id} role="separator" />;
          }
          const availability = () => itemAvailability(item);
          const command = () => item.kind === "button" &&
            (item.action.kind === "tychoCommand" || item.action.kind === "pluginCommand")
            ? commandRegistry.get(item.action.commandId)
            : undefined;
          const shortcut = () => item.kind === "button" ? item.shortcut ?? command()?.keybinding : undefined;
          return (
            <div class="main-toolbar-menu-entry">
              <button
                ref={(element) => itemRefs.set(item.id, element)}
                type="button"
                class="main-toolbar-menu-item"
                classList={{ "is-expanded": item.kind === "menu" && expandedMenuId() === item.id }}
                role="menuitem"
                data-toolbar-menu-id={item.id}
                data-toolbar-item-id={item.id}
                aria-disabled={availability().disabled}
                aria-description={availability().reason ?? (item.kind === "button" ? item.tooltip : undefined)}
                aria-haspopup={item.kind === "menu" ? "menu" : undefined}
                aria-expanded={item.kind === "menu" ? expandedMenuId() === item.id : undefined}
                title={availability().reason ?? (item.kind === "button"
                  ? buttonTitle(item, undefined, command()?.keybinding)
                  : item.label)}
                onMouseEnter={() => {
                  if (item.kind === "menu" && !availability().disabled) setExpandedMenuId(item.id);
                  else setExpandedMenuId(null);
                }}
                onClick={(event) => invoke(item, event)}
                onAuxClick={(event) => { if (event.button===1 && item.kind==="button") invoke(item,event); }}
              >
                <span class="main-toolbar-menu-item-icon" aria-hidden="true">
                  <Show when={item.icon && !(item.kind==="button" && item.displayMode==="textOnly")}>
                    <ToolbarIcon icon={item.icon} />
                  </Show>
                </span>
                <span class="main-toolbar-menu-item-label">{item.label}</span>
                <Show when={shortcut()}>
                  <span class="main-toolbar-menu-item-key">{shortcut()}</span>
                </Show>
                <Show when={item.kind === "menu"}>
                  <ProductIcon icon="chevron-right" />
                </Show>
              </button>
              <Show when={item.kind === "menu" && expandedMenuId() === item.id ? item : null}>
                {(menuItem) => (
                  <MainToolbarMenuPanel
                    items={menuItem().kind === "menu" ? menuItem().children : []}
                    anchor={itemRefs.get(item.id)!}
                    parentAnchor={itemRefs.get(item.id)!}
                    label={`${item.label} menu`}
                    onClose={props.onClose}
                    surface={props.surface}
                    onBack={() => {
                      setExpandedMenuId(null);
                      itemRefs.get(item.id)?.focus({ preventScroll: true });
                    }}
                  />
                )}
              </Show>
            </div>
          );
        }}
      </For>
    </div>
  );
}

export function MainToolbarMenu(props: MainToolbarMenuProps): JSX.Element {
  createEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!target.closest(".main-toolbar-menu") && !target.closest(".main-toolbar-menu-trigger")) {
        props.onClose(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown, true);
    onCleanup(() => window.removeEventListener("pointerdown", handlePointerDown, true));
  });

  return (
    <Portal>
      <MainToolbarMenuPanel {...props} />
    </Portal>
  );
}
