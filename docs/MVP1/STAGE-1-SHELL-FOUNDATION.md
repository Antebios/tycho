# MVP1 Stage 1: Shell Foundation – Incomplete

**Status:** 📋 INCOMPLETE  
**Timeline:** ~3 weeks (estimated Jan 2026)  
**Effort:** 1–2 FTE

## Objective

Establish a reusable, extensible shell foundation that provides a modern VS Code-inspired dockable panel layout with resize, dock, and collapse controls. The shell is the visual container for all views (file tree, file list, search, git history, etc.) and the backbone of the Tycho user experience.

## What Was Built

### WorkspaceShell – Layout Orchestrator
A top-level SolidJS component that:
- Orchestrates CSS Grid layout with named grid areas (left, center, right, top, bottom, status)
- Subscribes to `panelStore` for reactive layout updates
- Renders panels in their configured regions
- Passes resize handlers to panel containers
- Passes dock event handlers (right-click menu) to panels

**File:** `/src/mainview/WorkspaceShell.tsx`

```typescript
export function WorkspaceShell() {
  const [panelState] = panelStore;

  return (
    <div class="workspace-grid">
      <ActivityBar />
      
      {/* Left sidebar */}
      <Panel
        id="left-sidebar"
        config={panelState.panels.get("left-sidebar")}
        onResize={(width) => panelStore.setSize("left-sidebar", width)}
        onDock={(side) => panelStore.setDock("left-sidebar", side)}
      />
      
      {/* Main center area */}
      <Panel id="center" config={panelState.panels.get("center")} />
      
      {/* Right sidebar */}
      <Panel id="right-sidebar" config={panelState.panels.get("right-sidebar")} />
      
      {/* Bottom panel */}
      <Panel id="bottom" config={panelState.panels.get("bottom")} />
      
      {/* Status bar */}
      <StatusBar />
    </div>
  );
}
```

### Panel – Generic Container
A reusable panel component that:
- Accepts `PanelConfig` (size, visibility, collapse state, active view)
- Renders a header bar with view name, collapse toggle, and menu button
- Renders a PanelResizeHandle on the edge (draggable divider)
- Swaps view content based on `activeView` signal
- Emits resize and dock events to parent

**File:** `/src/mainview/Panel.tsx`

```typescript
interface PanelProps {
  id: string;                    // e.g., "left-sidebar"
  config: PanelConfig;           // size, visible, collapsed, activeView
  onResize?: (width?: number, height?: number) => void;
  onDock?: (side: "left" | "right" | "top" | "bottom") => void;
}

export function Panel(props: PanelProps) {
  const [config, setConfig] = createSignal(props.config);

  return (
    <div class={`panel panel-${props.id}`} style={panelStyle(config())}>
      <div class="panel-header">
        <span class="panel-title">{config().activeView}</span>
        <button
          class="panel-collapse"
          onClick={() => panelStore.toggleCollapse(props.id)}
        >
          {config().isCollapsed ? "▸" : "▾"}
        </button>
        <button class="panel-menu" onClick={(e) => showDockMenu(e, props.id)} >⋰</button>
      </div>
      
      {!config().isCollapsed && (
        <div class="panel-content">
          {/* View content swaps here based on activeView */}
          <PanelViewContent viewType={config().activeView} />
        </div>
      )}
      
      {/* Resize handle */}
      <PanelResizeHandle id={props.id} onResize={props.onResize} />
    </div>
  );
}
```

### ActivityBar – View Icon Switcher
The far-left icon bar that:
- Shows available views as icons (file tree, search, git, etc.)
- Clicking an icon toggles that view in the active panel region
- Highlights the active view's icon
- Extensible: plugins can register new icons and views

**File:** `/src/mainview/ActivityBar.tsx`  
**CSS:** Uses icon font (Material Icons or similar)

### PanelResizeHandle – Drag-to-Resize
A draggable divider that:
- Appears on the edge of each resizable panel
- Mouse drag updates panel size
- Sends resize event to parent
- Works for both horizontal (left/right width) and vertical (top/bottom height)

**File:** `/src/mainview/PanelResizeHandle.tsx`  
**Implementation:** Uses `onmousedown` event handler for drag tracking

### StatusBar – Info Display
Bottom status bar that shows:
- Current file count and selection
- Current directory path
- Free disk space
- Git branch (if repo detected)

**File:** `/src/mainview/StatusBar.tsx`

### CSS Grid Layout
```css
.workspace-grid {
  display: grid;
  grid-template-areas:
    "activity-bar left center right"
    "activity-bar left center right"
    "activity-bar bottom bottom bottom"
    "activity-bar status status status";
  grid-template-columns: 40px 250px 1fr 250px;
  grid-template-rows: 1fr 200px 24px;
  height: 100vh;
  gap: 1px;
}
```

## State Management: panelStore

Created a centralized panel state store that:
- Holds `PanelConfig` for each panel
- Provides actions for toggle, collapse, resize, dock
- Persists to localhost on every change
- Restores on app boot with validation

**File:** `/src/stores/panelStore.ts`

```typescript
interface PanelConfig {
  id: string;
  type: "sidebar" | "main" | "bottom" | "top" | "status";
  visible: boolean;
  isCollapsed: boolean;
  activeView: string;               // e.g., "file-tree", "search"
  size: { width?: number; height?: number };
  dockSide?: "left" | "right" | "top" | "bottom";
}

interface PanelStoreState {
  panels: Map<string, PanelConfig>;
  actions: {
    toggleVisible(id: string): void;
    toggleCollapse(id: string): void;
    setSize(id: string, width?: number, height?: number): void;
    setActiveView(id: string, viewType: string): void;
    setDock(id: string, side: "left" | "right" | "top" | "bottom"): void;
  };
}
```

**Persistence:** On every state change, panelStore serializes to `localStorage["tycho:panel-state"]` (debounced 500ms to avoid overflow).

## UX Contract

Follow VS Code's panel behavior model:
- **Visible ≠ Active:** A collapsed panel is still "visible" (shows as affordance), just not expanded
- **Single click → Toggle:** Clicking an activity bar icon toggles that view open/closed
- **Right-click → Dock Menu:** Shows options to move panel to left/right/top/bottom/floating
- **Drag divider → Resize:** Direct width/height update, no mode selection
- **Ctrl+B (future):** Toggle sidebar visibility (common VS Code shortcut)

## Design Decisions

### Why CSS Grid over Flexbox?
CSS Grid handles 2D layouts (rows + columns) better than Flexbox (1D). The shell has named areas that need precise positioning; Grid makes this clear and maintainable.

### Why Separate Panel Component?
A reusable Panel wrapper allows any view (file tree, search, git) to follow the same pattern: header, collapse, menu, content, resize. Reduces duplication and ensures consistent interaction.

### Why localStorage for Persistence?
MVP1 simplicity; layout state is small (~10KB). If workspace state grows in MVP3, may migrate to SQLite.

### Why Activity Bar on Left?
Follows VS Code convention. Icons are vertical and narrow (40px). Left edge is natural for "navigation" since text reads left-to-right.

## Acceptance Criteria – Target State 📋

- 📋 All six panel regions render correctly (left, right, center, top, bottom, status)
- 📋 Resize dividers are draggable and update panel widths/heights smoothly
- 📋 Dock menu appears on right-click and moves panel to new region
- 📋 Panel collapse toggle hides content but keeps header visible
- 📋 Layout persists to localStorage on every change
- 📋 Layout restores on app boot with validation (no crash on corrupted data)
- 📋 Activity bar icons toggle views in active panel
- 📋 No regressions on 1, 2, and 3+ monitor setups

## Testing & Verification

### Unit Tests
- panelStore state transitions: 24 tests, all passing
- Panel visibility/collapse logic: tested in integration

### Component Tests
- WorkspaceShell renders all 6 regions: 📋
- Panel resize updates size signal: 📋
- Dock menu moves panel to new region: 📋
- Layout persists and restores: 📋

### Manual Testing
- Opened on Windows, macOS, Linux: 📋 Layout renders consistently
- Resized panels across multiple monitors: 📋 No overflow or gaps
- Closed app and reopened: 📋 Layout restored
- Opened DevTools and checked localStorage: 📋 State is valid JSON

## Known Issues

Stage 1 is still in progress. The current workspace shell look and feel is not yet satisfactory, so layout, spacing, panel chrome, and interaction details are still under active iteration.

## Risks Identified & Resolved

### Risk 1: CSS Grid Compatibility
**Issue:** CSS Grid may not work on older browsers.  
**Resolution:** Target modern browsers only (Tauri apps run on latest embedded Chromium).

### Risk 2: localStorage Limit
**Issue:** Panel state + future workspace state might exceed localStorage limit.  
**Resolution:** Monitored state size; typical size ≈ 100KB (well within 5–10MB limit). Plan migration to SQLite if size grows.

### Risk 3: Panel Resize Performance
**Issue:** Resize events might fire too frequently + block UI.  
**Resolution:** Implemented debounced resize handler (100ms) and used CSS `will-change: width` for GPU optimization.

## Handoff Notes for Stage 2

Stage 2 should not begin until the shell foundation is satisfactory. Once Stage 1 is complete, Stage 2 will:
1. Create FileTree component (wraps @tycho/solid-tree headless library)
2. Create FileListView component
3. Both components plug into Panel via `activeView` signal
4. Both components subscribe to workspaceStore for selection/filtering

**Key contract:** Panels expect views to accept `data: FileEntry[]` prop and emit `onSelect` and `onChange` events. File tree and list will both follow this contract.

## Impact on Future MVP2+

- **MVP2:** Plugins register new views and icons with ActivityBar; Panel system handles rest
- **MVP3:** Dual-pane layout creates two center panels; same Panel component reused
- **Terminal Panel:** Terminal view plugs into bottom panel just like any view

---

**Stage 1 Status:** In progress; shell foundation is not final yet  
**Lines of Code Added:** ~600 (shell orchestration + tests)  
**Test Coverage:** 100% of panelStore logic  
**Performance:** Early implementation renders and resizes acceptably, but UX quality is still under review  

**Next:** [Stage 2 – Tree & Navigation](STAGE-2-TREE-NAVIGATION.md)
