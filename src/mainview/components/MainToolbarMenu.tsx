import { For, Show, createEffect, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { commandRegistry } from "../state/commandRegistry";
import { usesSplitVariables, type MainToolbarItem } from "../utils/mainToolbarConfigHelpers";
import { paneStore } from "../state/paneStore";
import { executableForCurrentPlatform } from "../utils/toolbarExecutableActions";
import { ProductIcon, ToolbarIcon } from "./ProductIcon";

interface MainToolbarMenuProps {
  items: MainToolbarItem[];
  anchor: HTMLElement;
  label: string;
  onClose: (restoreFocus: boolean) => void;
  onBack?: () => void;
  onInvokeExecutable: (item: Extract<MainToolbarItem, { kind: "button" }>, event?: MouseEvent) => void;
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
  if (!item.enabled) return { disabled: true, reason: "Disabled in toolbar settings." };
  if (item.kind === "menu") return { disabled: false };
  if (item.action.kind === "executable") {
    if (!executableForCurrentPlatform(item.action.executables)) {
      return { disabled: true, reason: "No executable is configured for this platform." };
    }
    return usesSplitVariables(item.action) && paneStore.state.orientation === "single"
      ? { disabled: true, reason: "Uses two-pane variables; available in split view." }
      : { disabled: false };
  }
  const command = commandRegistry.get(item.action.commandId);
  if (!command) {
    return item.action.kind === "pluginCommand"
      ? { disabled: true, reason: "Plugin command is unavailable until its provider is loaded." }
      : { disabled: true, reason: "Command is unavailable." };
  }
  if (command.when && !command.when()) {
    return { disabled: true, reason: "Command is unavailable in the current context." };
  }
  return { disabled: false };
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
    if (
      (item.action.kind === "tychoCommand" || item.action.kind === "pluginCommand") &&
      commandRegistry.execute(item.action.commandId, {
        modifierKeys: [
          event?.ctrlKey ? "control" : null,
          event?.altKey ? "alt" : null,
          event?.shiftKey ? "shift" : null,
          event?.metaKey ? "meta" : null,
        ].filter((key): key is "control" | "alt" | "shift" | "meta" => Boolean(key)),
      })
    ) {
      props.onClose(false);
    } else if (item.action.kind === "executable") {
      props.onInvokeExecutable(item, event);
    }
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
            return <div class="main-toolbar-menu-separator" role="separator" />;
          }
          const availability = () => itemAvailability(item);
          const command = () => item.kind === "button" &&
            (item.action.kind === "tychoCommand" || item.action.kind === "pluginCommand")
            ? commandRegistry.get(item.action.commandId)
            : undefined;
          return (
            <div class="main-toolbar-menu-entry">
              <button
                ref={(element) => itemRefs.set(item.id, element)}
                type="button"
                class="main-toolbar-menu-item"
                classList={{ "is-expanded": item.kind === "menu" && expandedMenuId() === item.id }}
                role="menuitem"
                data-toolbar-menu-id={item.id}
                aria-disabled={availability().disabled}
                aria-description={availability().reason}
                aria-haspopup={item.kind === "menu" ? "menu" : undefined}
                aria-expanded={item.kind === "menu" ? expandedMenuId() === item.id : undefined}
                title={availability().reason ?? (command()?.keybinding ? `${item.label} (${command()!.keybinding})` : item.label)}
                onMouseEnter={() => {
                  if (item.kind === "menu" && !availability().disabled) setExpandedMenuId(item.id);
                  else setExpandedMenuId(null);
                }}
                onClick={(event) => invoke(item, event)}
              >
                <span class="main-toolbar-menu-item-icon" aria-hidden="true">
                  <Show when={item.icon}>
                    <ToolbarIcon icon={item.icon} />
                  </Show>
                </span>
                <span class="main-toolbar-menu-item-label">{item.label}</span>
                <Show when={command()?.keybinding}>
                  <span class="main-toolbar-menu-item-key">{command()!.keybinding}</span>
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
                    onInvokeExecutable={props.onInvokeExecutable}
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
