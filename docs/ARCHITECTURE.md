# Tycho Architecture – Detailed Design Guide

## Overview

Tycho is built on a **layered, modular architecture** that separates concerns across four key levels:

1. **Desktop Shell** (Tauri + Rust)
2. **UI Layer** (SolidJS components)
3. **State Management** (Signals and stores)
4. **Core Libraries** (Headless logic and utilities)

Each layer is independently testable, and layers communicate via well-defined interfaces.

## Layer 1: Desktop Shell (Tauri + Rust)

### Purpose
Provide native OS integration (file I/O, process spawning, window management, system resources) while isolating security concerns.

### Key Responsibilities
- **Tauri Runtime:** Window creation, IPC message routing, security policy enforcement
- **File System Operations:** Direct file reads/writes, directory traversal, metadata queries
- **Process Management:** Spawn and monitor child processes (git, ripgrep, formatters, terminal)
- **Platform Abstractions:** Windows drive enumeration, Linux/macOS mount detection, USB device APIs
- **Plugin Loading:** Runtime bootstrap for VSX-compatible plugin modules (MVP2+)

### Architecture
```
┌───────────────────────────────────────────┐
│    Tauri Window & IPC Router              │
├───────────────────────────────────────────┤
│                                           │
│  +─────────────────────┐                  │
│  │ Rust Command Layer  │                  │
│  +─────────────────────┘                  │
│          ↓                                │
│  +─────────────────────────────────────┐  │
│  │ Native Services Layer               │  │
│  │                                     │  │
│  │ • File System Service               │  │
│  │ • Git Service (libgit2 or CLI)      │  │
│  │ • Process Manager                   │  │
│  │ • Device Enumerator                 │  │
│  │ • Watch/Index Manager               │  │
│  +─────────────────────────────────────┘  │
│                                           │
└───────────────────────────────────────────┘
```

### Commands (IPC Endpoints)
The frontend communicates with Rust via tagged IPC commands:

```rust
#[tauri::command]
async fn list_directory(path: String) -> Result<Vec<FileEntry>>;

#[tauri::command]
async fn read_file(path: String) -> Result<String>;

#[tauri::command]
async fn watch_directory(path: String) -> Result<WatchHandle>;

#[tauri::command]
async fn git_status(path: String) -> Result<GitStatus>;

#[tauri::command]
async fn spawn_process(command: String, args: Vec<String>) -> Result<ProcessHandle>;
```

Each command returns `Result<T>` for proper error handling on the frontend.

## Layer 2: UI Layer (SolidJS Components)

### Purpose
Render the interactive user interface using reactive SolidJS components with proper separation of presentation and state management.

### Component Hierarchy
```
App.tsx
├── WorkspaceShell.tsx (layout orchestrator)
│   ├── ActivityBar.tsx (view icon bar)
│   ├── Panel.tsx (generic container for views)
│   │   ├── FileTree.tsx (tree view wrapper)
│   │   ├── FileListView.tsx (list/grid/thumbnail views)
│   │   ├── SearchPanel.tsx (search results)
│   │   └── [other sidebar views]
│   ├── TabBar.tsx (tab management)
│   ├── Breadcrumb.tsx (path navigation)
│   └── StatusBar.tsx (status/info bar)
└── [future Plugin Loader]
```

### Component Responsibilities

#### WorkspaceShell
- Orchestrates CSS Grid layout with named areas
- Maps panel state to visual regions
- Coordinates drag-to-resize and dock menus
- Subscribes to panelStore for reactive layout updates
- Manages focus and keyboard event routing

#### FileTree
- Wrapper around `@tycho/solid-tree` core library
- Props: `rootPath`, `onSelect`, `onExpand`, `onDragDrop`
- Uses `createTreeState()` to manage tree structure and selections
- Uses `createTreeIcons()` to resolve file extension icons
- Integrates git status decorators (badges on nodes)

#### FileListView
- Renders files and directories in selected mode (list, grid, details, thumbnail)
- Shared with FileTree: same `selectedItems`, `sortConfig`, `filterState`
- Each mode is a subcomponent (ListView, GridView, DetailView, ThumbnailView)
- Handles right-click context menus and keyboard commands

#### ActivityBar
- Icon grid tied to available views
- Clicking an icon toggles that view in the active panel region
- Extensible: plugins register new icons and view references

### Design Patterns

#### Props-Down, Events-Up
- Components accept data via props (immutable)
- Components emit events (onSelect, onChange, onRename) up to parent
- Parent updates state; state change flows back down as new props

#### Solid Signals
- Use `createSignal()` for local component state (e.g., scroll position, hover state)
- Avoid local state for business logic; lift to stores
- Use `createMemo()` for derived state (filtered list, computed totals)

#### Headless Components
- @tycho/solid-tree is headless: logic separate from rendering
- FileTree.tsx is a thin wrapper that renders the tree; logic lives in `createTreeState()`
- This allows testing logic without DOM and reusing logic across views

## Layer 3: State Management (Signals & Stores)

### Purpose
Centralize and persist all application state with reactive signal-based updates.

### Stores

#### panelStore
Controls shell layout state (which panels visible, where, collapsed, sizes).

```typescript
interface PanelConfig {
  id: string;                    // e.g., "left-sidebar", "bottom-terminal"
  type: "sidebar" | "main" | "bottom" | "top" | "status";
  visible: boolean;
  isCollapsed: boolean;
  activeView: string;            // e.g., "file-tree", "search", "git-history"
  size: { width?: number; height?: number };
  dockSide?: "left" | "right" | "top" | "bottom";
}

interface PanelStoreState {
  panels: Map<string, PanelConfig>;
  actions: {
    toggleVisible(id: string): void;
    toggleCollapse(id: string): void;
    setSize(id: string, width?: number, height?: number): void;
    setActiveView(id: string, view: string): void;
    setDock(id: string, side: "left" | "right" | "top" | "bottom"): void;
  };
}
```

**Persistence:** panelStore serializes to `localStorage` on every change; restored on app boot with validation.

#### workspaceStore
Tracks active file system location, open tabs, selection, view modes, filters, and saved workspaces.

```typescript
interface WorkspaceState {
  activeTab: TabId;
  tabs: Map<TabId, {
    id: TabId;
    path: string;                 // current directory
    viewMode: "list" | "grid" | "details" | "gallery";
    sortBy: "name" | "date" | "size" | "type";
    filterPattern: string;        // glob or regex
    searchQuery: string;
    selectedItems: Set<string>;   // file names
    pinnedItems: Set<string>;
  }>;
  pinnedDirectories: string[];    // quick access favorites
  collections: Map<string, {
    id: string;
    name: string;
    paths: string[];              // grouped shortcuts
  }>;
  workspaces: Map<string, WorkspaceProfile>; // named layouts
}

interface WorkspaceProfile {
  id: string;
  name: string;                   // e.g., "Personal", "Work", "Project ABC"
  createdAt: number;
  panelConfig: PanelConfig[];      // saved layout
  tabs: TabConfig[];               // saved tab groups
  theme?: string;
  settings?: Record<string, any>;
}
```

**Persistence:** workspaceStore serializes to `localStorage` and optionally to files for workspace profiles.

### Signal Usage
```typescript
// Create a reactive signal for active directory
const [activeDirectory, setActiveDirectory] = createSignal("/home/user/projects");

// Create a derived signal for files in that directory
const filesInDirectory = createAsync(
  async () => await invoke("list_directory", { path: activeDirectory() })
);

// Component automatically updates when activeDirectory changes
<For each={filesInDirectory()}>
  {(file) => <FileItem {...file} />}
</For>
```

### Cross-Store Communication
Stores are independent but can trigger updates in each other via events:
- File tree selection → update workspaceStore.selectedItems
- Tab change → update workspaceStore.activeTab
- Workspace load → reset both panelStore and workspaceStore

## Layer 4: Core Libraries

### @tycho/solid-tree
Headless tree library exporting pure functions and factories:

```typescript
// Pure function: format hierarchical input into flat visible nodes
export function flattenTree<T>(
  nodes: TreeNode<T>[],
  expandedIds: Set<string>
): VisibleNode<T>[];

// Factory: create stateful tree manager
export function createTreeState<T>(
  initialData: TreeNode<T>[],
  options?: TreeOptions<T>
) {
  return {
    state: Signal<TreeState<T>>,
    actions: {
      expand(id: string): void,
      collapse(id: string): void,
      select(id: string, multi?: boolean): void,
      getSelected(): TreeNode<T>[],
      // ... more
    }
  };
}

// Addon factory: layer keyboard navigation
export function createTreeKeyboard(
  dom: HTMLElement,
  treeState: TreeState<T>
): Disposable;

// Addon factory: layer drag-and-drop
export function createTreeDnd(
  treeState: TreeState<T>,
  options?: DndOptions
): Disposable;
```

**Why headless?** Logic is decoupled from rendering, so:
- Tests run without DOM
- Logic can be reused in different UI frameworks
- Performance is predictable (no component overhead)

### Supporting Libraries
- **chokidar** (file watching): Cross-platform directory monitoring with event aggregation
- **simple-git** or **libgit2**: Git operations (status, log, diff, stage/unstage)
- **fuse.js** (fuzzy search): Fast client-side search for filtering
- **@tanstack/solid-virtual** (virtualization): Efficient rendering of 50K+ list items

## Data Flow & State Updates

### User Action → UI Update Flow

```
1. User clicks a file in the tree
   ↓
2. FileTree.tsx receives click event
   ↓
3. Calls treeState.select(id) via createTreeState()
   ↓
4. TreeState signal updates (new selected items)
   ↓
5. workspaceStore.selectedItems also updates (via onSelect callback)
   ↓
6. FileListView re-renders (subscribed to workspaceStore.selectedItems)
   ↓
7. UI reflects new selection
```

### Async File System Operation Flow

```
1. User initiates copy operation
   ↓
2. Frontend invokes Tauri command: invoke("copy_files", paths)
   ↓
3. Rust backend performs copy, emits progress events
   ↓
4. Events arrive at frontend via tauri.event.listen()
   ↓
5. workspaceStore.backgroundJobs signal updates
   ↓
6. Progress panel updates for each event
   ↓
7. On completion, invoke("watch_directory") to refresh listing
   ↓
8. Directory listing reloads, UI updates
```

## Extension Points (MVP2+)

### Plugin Host Interface
```typescript
interface PluginHost {
  registerView(descriptor: ViewDescriptor): ViewHandle;
  registerCommand(def: CommandDefinition): CommandHandle;
  on(event: string, handler: (data: any) => void): Disposable;
  getActiveWorkspace(): WorkspaceState;
  executeCommand(id: string, args?: any): Promise<any>;
  
  // File system hooks
  files: {
    watch(path: string, options?: WatchOptions): Disposable;
    onDidChange(handler: (change: FileChangeEvent) => void): Disposable;
    readFile(path: string): Promise<string>;
    writeFile(path: string, content: string): Promise<void>;
  };
}
```

Plugins receive this interface at runtime and can:
- Add sidebar views (e.g., Git history, search results)
- Register commands (invoked via keyboard, menu, toolbar)
- Listen to file system changes and update decorators
- Hook into workspace load/save lifecycle

## Performance Constraints

### Rendering (UI Layer)
- **TanStack Virtual:** Only visible DOM nodes are rendered (50K+ items at 60 fps)
- **Memoization:** FileTree.tsx memoizes child renders to avoid unnecessary re-renders
- **Large trees:** Test with real 10K+ node directories to validate performance

### File System Operations (Rust Layer)
- **Async I/O:** All file operations are async; no blocking calls in main thread
- **Watch throttling:** chokidar is configured to aggregate file events (100ms debounce) to avoid UI thrashing
- **Index strategy:** For MVP3+, lazy-load and cache directory listings

### State Updates (Store Layer)
- **Batch updates:** Multiple store changes in one tick are coalesced
- **Selective subscriptions:** Components only re-render if their subscribed signals change
- **Lazy restore:** On app boot, workspace state is restored progressively (shell first, then details)

## Security Model

### Tauri Isolation
- Frontend (JS) can only communicate with Rust via explicit IPC commands
- No direct file system access from JS
- All paths are validated and sandboxed in Rust

### Plugin Sandbox (MVP2+)
- Plugins are loaded as separate modules with restricted API access
- Plugin manifest declares required capabilities (files, commands, views)
- Plugin lifecycle is managed; plugins cannot hold arbitrary references

### Credential Handling
- Credentials for SSH/SFTP stored in OS keychain (not localStorage)
- Git credentials delegated to OS (CRED_HELPER)
- Plugin config stored in encrypted workspace profiles

## Build & Packaging

### Development
- **Frontend:** `bun dev` launches Vite dev server with HMR
- **Backend:** `tauri dev` launches Rust app + Vite dev server
- **Both:** `bun run tauri dev` (uses foreDevCommand and beforeDevCommand from tauri.conf.json)

### Production
- **Frontend:** `bun run build` → Vite bundle to `dist/`
- **Backend:** `bun run tauri build` → Rust binary compiled, frontend assets bundled
- **Artifacts:** Platform-specific installers (Windows .exe, Linux .AppImage, macOS .dmg)

## Testing Strategy

### Unit Tests
- **Logic:** `@tycho/solid-tree` has 148 unit tests (tree state, keyboard nav, DnD logic)
- **State:** panelStore and workspaceStore have isolated tests
- **Utilities:** Path handling, icon resolution, git command formatting

### Component Tests
- **Interactions:** FileTree keyboard navigation, panel resizing, tab switching
- **State flow:** Component receives store updates and renders correctly
- **Edge cases:** Empty directories, permission errors, device disconnection

### Integration Tests
- **IPC flow:** Frontend command → Rust handler → response
- **Persistence:** Save state → close app → reopen → verify state restored
- **Plugins:** Load plugin → register view → display in UI

### Cross-Platform Tests
- **Paths:** Windows backslash vs POSIX forward slash
- **Drives:** Windows drive letters vs Linux mount points
- **Permissions:** Read-only directories, network shares, USB unmount

---

**Status:** MVP1 Stage 1 in progress; shell architecture still being refined  
**Next Changes:** Finalize workspace shell foundation, then continue MVP1 stages 2-4  
**Last Updated:** March 31, 2026
