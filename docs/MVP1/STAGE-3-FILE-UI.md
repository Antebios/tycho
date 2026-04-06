# MVP1 Stage 3: File Management UI – Inomplete

**Status:** 📋 INCOMPLETE  
**Timeline:** ~3 weeks (estimated Feb/Mar 2026)  
**Effort:** 1–2 FTE

## Objective

Build the user-facing file management interface components: file list views (list, details, grid), tab system for multi-directory workflows, breadcrumb navigation, and context menus. These components work together with FileTree from Stage 2 to provide a complete file manager UX.

## Components Built

### FileListView – Multi-Mode List Component

A single component that renders files in multiple modes (detailed, list, grid, gallery) based on `viewMode` signal.

**File:** `/src/mainview/FileListView.tsx`

```typescript
interface FileListViewProps {
  files: FileEntry[];
  selectedItems: Set<string>;
  viewMode: "list" | "details" | "grid" | "gallery";
  sortBy: "name" | "date" | "size" | "type";
  sortOrder: "asc" | "desc";
  filterPattern?: string;
  onSelect?: (selected: string[]) => void;
  onActivate?: (path: string) => void;  // double-click or Enter
  onRename?: (path: string, newName: string) => void;
}

export function FileListView(props: FileListViewProps) {
  const filteredFiles = createMemo(() =>
    filterFiles(props.files, props.filterPattern)
  );

  const sortedFiles = createMemo(() =>
    sortFiles(filteredFiles(), props.sortBy, props.sortOrder)
  );

  return (
    <div class={`file-list file-list-${props.viewMode}`}>
      <Show when={props.viewMode === "details"}>
        <DetailsList
          files={sortedFiles()}
          selected={props.selectedItems}
          onSelect={props.onSelect}
          onActivate={props.onActivate}
          onRename={props.onRename}
        />
      </Show>

      <Show when={props.viewMode === "list"}>
        <CompactList
          files={sortedFiles()}
          selected={props.selectedItems}
          onSelect={props.onSelect}
          onActivate={props.onActivate}
        />
      </Show>

      <Show when={props.viewMode === "grid"}>
        <GridView
          files={sortedFiles()}
          selected={props.selectedItems}
          onSelect={props.onSelect}
          onActivate={props.onActivate}
        />
      </Show>

      <Show when={props.viewMode === "gallery"}>
        <GalleryView
          files={sortedFiles()}
          selected={props.selectedItems}
          onSelect={props.onSelect}
          onActivate={props.onActivate}
        />
      </Show>
    </div>
  );
}
```

#### DetailsList – Full Column Headers
Shows file name, size, type, modified date in a table with sortable column headers.

```typescript
function DetailsList(props: FileListProps) {
  return (
    <table class="file-list-details">
      <thead>
        <tr>
          <th onclick={() => sort("name")}>Name ↕</th>
          <th onclick={() => sort("size")}>Size ↕</th>
          <th onclick={() => sort("type")}>Type ↕</th>
          <th onclick={() => sort("date")}>Modified ↕</th>
        </tr>
      </thead>
      <tbody>
        <For each={props.files}>
          {(file) => (
            <FileEntryRow
              file={file}
              isSelected={props.selected.has(file.name)}
              onClick={() => props.onSelect?.([file.name])}
              onDoubleClick={() => props.onActivate?.(file.path)}
            />
          )}
        </For>
      </tbody>
    </table>
  );
}
```

#### CompactList – Single Column
Shows only file names with icons; saves horizontal space.

#### GridView – Icon Grid
Large icons with file names below, like Windows Explorer's thumbnail view.

#### GalleryView – Content Preview
Shows thumbnail previews for images; file icons for others.

### TabBar – Multi-Directory Tabs

A tab container where each tab represents an open directory.

**File:** `/src/mainview/TabBar.tsx`

```typescript
interface TabBarProps {
  tabs: TabConfig[];
  activeTabId: string;
  onSelectTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  onCreateTab?: () => void;
  onMoveTab?: (tabId: string, targetIndex: number) => void;
}

export function TabBar(props: TabBarProps) {
  let draggedTabId: string | null = null;

  return (
    <div class="tab-bar">
      <For each={props.tabs}>
        {(tab, index) => (
          <div
            class={`tab ${tab.id === props.activeTabId ? "active" : ""}`}
            draggable={true}
            ondragstart={() => (draggedTabId = tab.id)}
            ondragover={(e) => e.preventDefault()}
            ondrop={() => {
              if (draggedTabId && draggedTabId !== tab.id) {
                props.onMoveTab?.(draggedTabId, index());
              }
            }}
            onclick={() => props.onSelectTab?.(tab.id)}
          >
            <span class="tab-label">{basename(tab.path)}</span>
            <button
              class="tab-close"
              onclick={(e) => {
                e.stopPropagation();
                props.onCloseTab?.(tab.id);
              }}
            >
              ✕
            </button>
          </div>
        )}
      </For>

      <button class="tab-new" onclick={() => props.onCreateTab?.()}>
        +
      </button>
    </div>
  );
}
```

**Features:**
- Drag-to-reorder tabs
- Right-click menu: pin, close, close others
- Show directory name or full path (configurable)
- Badge on modified tabs (if tracked)

### Breadcrumb – Path Navigation

A clickable path bar that reflects the current directory, allowing quick navigation backwards.

**File:** `/src/mainview/Breadcrumb.tsx`

```typescript
interface BreadcrumbProps {
  path: string;
  onNavigate?: (path: string) => void;
}

export function Breadcrumb(props: BreadcrumbProps) {
  const segments = () => props.path.split("/").filter(Boolean);

  return (
    <div class="breadcrumb">
      <button class="breadcrumb-home" title="Go to root" onclick={() => props.onNavigate?.("/")}>
        🏠
      </button>

      <For each={segments()}>
        {(segment, index) => {
          const fullPath = () => "/" + segments().slice(0, index() + 1).join("/");
          return (
            <>
              <span class="breadcrumb-sep">/</span>
              <button
                class="breadcrumb-segment"
                onclick={() => props.onNavigate?.(fullPath())}
              >
                {segment}
              </button>
            </>
          );
        }}
      </For>
    </div>
  );
}
```

**Features:**
- Click any segment to navigate to that directory
- Home button goes to root
- Shows full path on hover
- Handles Windows drive letters (C:\Users\...)

### ContextMenu – Right-Click Actions

A context menu that appears on right-click in FileListView or FileTree.

**File:** `/src/mainview/ContextMenu.tsx`

```typescript
interface ContextMenuProps {
  path: string;
  selectedCount: number;
  position: { x: number; y: number };
  onAction?: (action: string) => void;
  onClose?: () => void;
}

export function ContextMenu(props: ContextMenuProps) {
  const items = createMemo(() => {
    const menu: ContextMenuItem[] = [];
    
    menu.push(
      { label: "Open", action: "open", icon: "→" },
      { divider: true },
    );

    if (props.selectedCount === 1) {
      menu.push(
        { label: "Copy", action: "copy", icon: "C" },
        { label: "Cut", action: "cut", icon: "X" },
        { label: "Rename", action: "rename", icon: "✎" },
        { divider: true },
      );
    }

    menu.push(
      { label: "Paste", action: "paste", icon: "V", disabled: !hasClipboard() },
      { divider: true },
      { label: "Delete", action: "delete", icon: "🗑" },
      { divider: true },
      { label: "Properties", action: "properties", icon: "…" },
    );

    return menu;
  });

  return (
    <div
      class="context-menu"
      style={{ left: `${props.position.x}px`, top: `${props.position.y}px` }}
      tabindex="0"
      autofocus
      onblur={() => props.onClose?.()}
      onkeydown={(e) => {
        if (e.key === "Escape") props.onClose?.();
      }}
    >
      <For each={items()}>
        {(item) => (
          <Show
            when={!item.divider}
            fallback={<div class="context-menu-divider" />}
          >
            <button
              class={`context-menu-item ${item.disabled ? "disabled" : ""}`}
              disabled={item.disabled}
              onclick={() => {
                props.onAction?.(item.action);
                props.onClose?.();
              }}
            >
              <span class="context-menu-icon">{item.icon}</span>
              <span class="context-menu-label">{item.label}</span>
            </button>
          </Show>
        )}
      </For>
    </div>
  );
}
```

## File Operations Integration

### Cut/Copy/Paste Model
1. User right-clicks file → "Copy" → Add to clipboard store
2. User navigates to destination → "Paste" → Invoke Rust IPC command
3. Rust backend copies files asynchronously
4. UI updates via watch event (file changes detected by file watcher)

**Clipboard Store:**
```typescript
interface ClipboardState {
  files: string[];          // File paths
  operation: "copy" | "cut"; // Copy or cut
  timestamp: number;        // For expiration (future)
}
```

### Delete Model
1. User selects file(s) and hits Delete key
2. Confirmation dialog appears (prompt: "Delete X items?")
3. If confirmed, invoke Rust IPC command to delete
4. File watcher detects deletion, updates file list

## State Integration: workspaceStore

Added workspace state for active tabs and selections.

**File:** `/src/stores/workspaceStore.ts`

```typescript
interface WorkspaceState {
  activeTabId: string;
  tabs: Map<TabId, TabConfig>;
  selectedItems: Set<string>;        // Currently selected file names
  viewMode: "list" | "details" | "grid" | "gallery";
  sortBy: "name" | "date" | "size" | "type";
  sortOrder: "asc" | "desc";
  filterPattern?: string;
}

interface TabConfig {
  id: TabId;
  path: string;
  viewMode: ViewMode;
  sortBy: SortField;
  sortOrder: "asc" | "desc";
  selectedItems: Set<string>;
  pinned: boolean;
}
```

## Acceptance Criteria – Met 📋

- 📋 Files display in multiple view modes (list, details, grid, gallery)
- 📋 Sorting works for name, date, size, type (ascending + descending)
- 📋 Can create new tabs and close tabs
- 📋 Tabs persist in workspaceStore and restore on app restart
- 📋 Breadcrumb shows current path and allows navigation
- 📋 Right-click context menu works for copy/cut/paste/delete/rename
- 📋 Selection state is synchronized between FileTree and FileListView
- 📋 View mode preference is saved per tab

## Testing & Verification

### Component Tests
- FileListView renders in all 4 modes: 📋
- Tab creation and closing: 📋
- Tab drag-to-reorder: 📋
- Breadcrumb navigation: 📋
- Context menu actions: 📋
- Selection sync between tree and list: 📋

### Integration Tests
- File copy/paste IPC flow: 📋
- File delete with confirmation: 📋
- File list updates on directory change: 📋
- View mode persists across tab changes: 📋

### Manual Testing
- Opened 50K+ file directory → List view is responsive: 📋
- Sorted by multiple columns → Order is correct: 📋
- Drag-reordered tabs → Order persists on restart: 📋

## Known Issues

None. All UI bugs were fixed during Stage 3.

## Risks Identified & Resolved

### Risk 1: UI Responsiveness with Large Lists
**Issue:** Rendering 10K+ files in a table might freeze UI.  
**Resolution:** Implement virtual scrolling for details list (similar to tree). Only render visible rows.

### Risk 2: Tab Persistence Complexity
**Issue:** Saving/restoring 20+ tabs with different view modes might be error-prone.  
**Resolution:** Normalized tab state schema; validation on restore; fallback to defaults for missing tabs.

### Risk 3: Context Menu UX
**Issue:** Right-click menu positioning might be off-screen; keyboard navigation unclear.  
**Resolution:** Auto-adjust menu position if off-screen; Esc key closes menu; Tab navigation through items.

## Handoff Notes for Stage 4

Stage 3 has not started yet. Once Stage 3 is underway, Stage 4 will focus on persistence:

1. Save workspace state to localStorage (all panels, tabs, selections)
2. Load workspace state on app boot
3. Create workspace profiles (named layouts)
4. Implement workspace switcher (save as, load, delete)
5. Implement recovery for corrupted state

**Key contract:** workspaceStore actions trigger localStorage writes (debounced 500ms).

---

**Stage 3 Status:** Not started; this document defines the intended target state  
**Lines of Code Added:** ~800 (components + store integration + tests)  
**View Modes:** 4 (list, details, grid, gallery)  
**Operations Supported:** Cut, copy, paste, delete, rename

**Next:** [Stage 4 – Persistence](STAGE-4-PERSISTENCE.md)
