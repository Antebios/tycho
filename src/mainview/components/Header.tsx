import { JSX, Show, createSignal, onMount, onCleanup } from "solid-js";
import { DropdownMenu } from "./DropdownMenu";
import { WindowControls } from "./WindowControls";
import { ProductIcon } from "./ProductIcon";
import type { ProductIconId } from "../utils/productIconIds";
import { isTauriRuntime } from "../utils/tauri";
import { layoutPopoverState } from "../state/layoutPopoverState";
import { LayoutPopover } from "./LayoutPopover";
import { windowPlatformStore } from "../state/windowPlatformStore";
import { commandRegistry } from "../state/commandRegistry";
import { panelStore } from "../state/panelStore";
import { settingsStore } from "../state/settingsStore";
import type { PanelId } from "../state/panelStoreHelpers";
import { CommandCenter } from "./CommandCenter";

interface HeaderProps {
  compactToolbar?: JSX.Element;
}

/** Label plus the registered shortcut, e.g. "Toggle Panel (Ctrl+J)". */
function commandTitle(commandId: string, fallbackLabel: string): string {
  const command = commandRegistry.get(commandId);
  const label = command?.label ?? fallbackLabel;
  return command?.keybinding ? `${label} (${command.keybinding})` : label;
}

/** Stored dock state, so the toggle stays consistent when a narrow window squeezes a dock out. */
function isDockOpen(panelId: PanelId): boolean {
  const panel = panelStore.state.panels[panelId];
  return panel.visible && !panel.collapsed;
}

export function Header(props: HeaderProps): JSX.Element {
  let layoutButtonRef: HTMLButtonElement | undefined;
  const [activeMenu, setActiveMenu] = createSignal<string | null>(null);
  const [collapsedMenuOpen, setCollapsedMenuOpen] = createSignal(false);

  const menuItems = ["File", "Edit", "Selection", "View", "Go", "Help"];

  // The compact toolbar shares the title bar, so the Command Center shrinks to its icon.
  const compactToolbarShown = () =>
    settingsStore.state.mainToolbarPlacement === "titlebar" &&
    settingsStore.state.mainToolbarConfig.enabled;

  onMount(() => {
    const closeMenu = () => {
      setActiveMenu(null);
      setCollapsedMenuOpen(false);
    };
    window.addEventListener("click", closeMenu);
    onCleanup(() => window.removeEventListener("click", closeMenu));
  });

  const toggleMenu = (item: string) => {
    setActiveMenu(activeMenu() === item ? null : item);
  };

  const dockToggle = (
    commandId: string,
    label: string,
    panelId: PanelId,
    icon: ProductIconId,
  ) => (
    <button
      type="button"
      class="header-action-btn"
      aria-label={label}
      aria-pressed={isDockOpen(panelId)}
      title={commandTitle(commandId, label)}
      onClick={() => commandRegistry.execute(commandId)}
    >
      <ProductIcon icon={icon} />
    </button>
  );

  // Double-clicking empty space in the header (the native title-bar
  // convention) toggles maximize/restore, matching OS window behavior
  // now that the native title bar is gone (decorations: false).
  const handleHeaderDblClick = (event: MouseEvent) => {
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest("button, input, [role='toolbar']")
    ) {
      return;
    }
    if (!isTauriRuntime()) return;
    void import("@tauri-apps/api/window").then(({ getCurrentWindow }) =>
      getCurrentWindow().toggleMaximize(),
    );
  };

  return (
    <header
      class="workspace-header"
      classList={{
        "workspace-header-macos": windowPlatformStore.info?.platform === "macos",
      }}
      onDblClick={handleHeaderDblClick}
    >
      {/* Always-draggable top strip so click-hold on the very top edge
          reliably moves the window on Windows. */}
      <div class="window-drag-strip" data-tauri-drag-region />

      {/* Brand and Menu */}
      <div class="header-brand">
        <span class="header-brand-logo">◆ Tycho</span>
      </div>

      {/* Menu Bar */}
      <nav class="header-menu">
        {menuItems.map((item) => (
          <div class="header-menu-item-wrapper">
            <button
              class={`header-menu-item ${activeMenu() === item ? "active" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                toggleMenu(item);
              }}
            >
              {item}
            </button>
            {activeMenu() === item && (
              <DropdownMenu
                category={item}
                onClose={() => setActiveMenu(null)}
              />
            )}
          </div>
        ))}
      </nav>

      <div class="header-menu-collapsed" onClick={(e) => e.stopPropagation()}>
        <button
          class="header-menu-hamburger-btn"
          aria-label="Open menu"
          title="Menu"
          onClick={(e) => {
            e.stopPropagation();
            setCollapsedMenuOpen((open) => !open);
            setActiveMenu(null);
          }}
        >
          <ProductIcon icon="menu" />
        </button>
        {collapsedMenuOpen() && (
          <div class="header-menu-collapsed-panel">
            {menuItems.map((item) => (
              <div class="header-menu-item-wrapper">
                <button
                  class={`header-menu-item ${activeMenu() === item ? "active" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleMenu(item);
                  }}
                >
                  <span>{item}</span>
                  <ProductIcon
                    icon="chevron-right"
                    class="header-menu-item-chevron"
                  />
                </button>
                {activeMenu() === item && (
                  <DropdownMenu
                    category={item}
                    onClose={() => setActiveMenu(null)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {props.compactToolbar}

      {/* Empty drag regions on both sides center the Command Center and keep
          the title bar draggable, including after the compact toolbar. */}
      <div class="header-spacer" data-tauri-drag-region />
      <Show when={!compactToolbarShown()}>
        <CommandCenter />
        <div class="header-spacer" data-tauri-drag-region />
      </Show>

      {/* Action Buttons */}
      <div class="header-actions">
        <Show when={compactToolbarShown()}>
          <CommandCenter iconOnly />
        </Show>
        {dockToggle("view.toggleLeftPanel", "Toggle Primary Side Bar", "left-sidebar", "layout-sidebar-left")}
        {dockToggle("view.toggleBottomPanel", "Toggle Panel", "bottom", "layout-panel")}
        {dockToggle("view.toggleRightPanel", "Toggle Secondary Side Bar", "right-sidebar", "layout-sidebar-right")}
        <div class="header-layout-control">
          <button
            ref={(element) => (layoutButtonRef = element)}
            type="button"
            class="header-action-btn"
            aria-label="Layout"
            title="Layout"
            aria-haspopup="dialog"
            aria-expanded={layoutPopoverState.isOpen()}
            onClick={(event) => {
              event.stopPropagation();
              layoutPopoverState.toggle();
            }}
          >
            <ProductIcon icon="layout" />
          </button>
          <Show when={layoutPopoverState.isOpen()}>
            <LayoutPopover
              onClose={(restoreFocus = false) => {
                layoutPopoverState.close();
                if (restoreFocus) {
                  layoutButtonRef?.focus({ preventScroll: true });
                }
              }}
            />
          </Show>
        </div>
      </div>

      <WindowControls />
    </header>
  );
}
