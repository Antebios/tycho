import { JSX, createSignal } from "solid-js";

interface HeaderProps {
  onPanelToggle?: (panel: "left" | "right" | "bottom") => void;
}

export function Header(props: HeaderProps): JSX.Element {
  const [searchQuery, setSearchQuery] = createSignal("");
  const [activeMenu, setActiveMenu] = createSignal<string | null>(null);

  const menuItems = ["File", "Edit", "Selection", "View", "Go"];

  return (
    <header class="workspace-header">
      {/* Brand and Menu */}
      <div class="header-brand">
        <span class="header-brand-logo">◆ Tycho</span>
      </div>

      {/* Menu Bar */}
      <nav class="header-menu">
        {menuItems.map((item) => (
          <button
            class={`header-menu-item ${activeMenu() === item ? "active" : ""}`}
            onClick={() => setActiveMenu(activeMenu() === item ? null : item)}
          >
            {item}
          </button>
        ))}
      </nav>

      {/* Search Bar */}
      <div class="header-search">
        <span class="material-symbols-outlined header-search-icon">search</span>
        <input
          type="text"
          class="header-search-input"
          placeholder="Find in project..."
          value={searchQuery()}
          onInput={(e) => setSearchQuery(e.currentTarget.value)}
        />
      </div>

      {/* Action Buttons */}
      <div class="header-actions">
        <button
          class="header-action-btn"
          title="Toggle left panel"
          onClick={() => props.onPanelToggle?.("left")}
        >
          <span class="material-symbols-outlined">menu</span>
        </button>
        <button
          class="header-action-btn"
          title="Toggle bottom panel"
          onClick={() => props.onPanelToggle?.("bottom")}
        >
          <span class="material-symbols-outlined">terminal</span>
        </button>
        <button
          class="header-action-btn"
          title="Toggle right panel"
          onClick={() => props.onPanelToggle?.("right")}
        >
          <span class="material-symbols-outlined">info</span>
        </button>
      </div>
    </header>
  );
}
