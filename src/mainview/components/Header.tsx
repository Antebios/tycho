import { JSX, createSignal, onMount, onCleanup } from "solid-js";
import { DropdownMenu } from "./DropdownMenu";
import { WindowControls } from "./WindowControls";
import { ProductIcon } from "./ProductIcon";
import { isTauriRuntime } from "../utils/tauri";

interface HeaderProps {
  onPanelToggle?: (panel: "left" | "right" | "bottom") => void;
}

/**
 * "Find in project..." bar next to the app menu is a non-functional stub
 * (no search actually wired up yet) — hidden until it can be gated behind
 * a real user setting. Flip to `true` once that setting exists.
 */
const SHOW_FIND_IN_PROJECT = false;

export function Header(props: HeaderProps): JSX.Element {
  const [searchQuery, setSearchQuery] = createSignal("");
  const [activeMenu, setActiveMenu] = createSignal<string | null>(null);
  const [collapsedMenuOpen, setCollapsedMenuOpen] = createSignal(false);

  const menuItems = ["File", "Edit", "Selection", "View", "Go", "Help"];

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

  // Double-clicking empty space in the header (the native title-bar
  // convention) toggles maximize/restore, matching OS window behavior
  // now that the native title bar is gone (decorations: false).
  const handleHeaderDblClick = () => {
    if (!isTauriRuntime()) return;
    void import("@tauri-apps/api/window").then(({ getCurrentWindow }) =>
      getCurrentWindow().toggleMaximize(),
    );
  };

  return (
    <header class="workspace-header" onDblClick={handleHeaderDblClick}>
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

      {/* Search Bar — hidden until gated behind a real user setting; see SHOW_FIND_IN_PROJECT */}
      {SHOW_FIND_IN_PROJECT && (
        <div class="header-search">
          <ProductIcon icon="search" class="header-search-icon" />
          <input
            type="text"
            class="header-search-input"
            placeholder="Find in project..."
            value={searchQuery()}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
          />
        </div>
      )}

      {/* Flexible spacer: grows to fill remaining space between the menu
          bar and the right-aligned action/window-control groups. Reserved
          for future header content (e.g. a search box, status indicator). */}
      <div class="header-spacer" data-tauri-drag-region />

      {/* Action Buttons */}
      <div class="header-actions">
        <button
          class="header-action-btn"
          title="Toggle left panel"
          onClick={() => props.onPanelToggle?.("left")}
        >
          <ProductIcon icon="layout-sidebar-left" />
        </button>
        <button
          class="header-action-btn"
          title="Toggle bottom panel"
          onClick={() => props.onPanelToggle?.("bottom")}
        >
          <ProductIcon icon="layout-panel" />
        </button>
        <button
          class="header-action-btn"
          title="Toggle right panel"
          onClick={() => props.onPanelToggle?.("right")}
        >
          <ProductIcon icon="layout-sidebar-right" />
        </button>
      </div>

      <WindowControls />
    </header>
  );
}
