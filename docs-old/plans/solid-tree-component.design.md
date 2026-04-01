# `@tycho/solid-tree` — Design Document

> **Status:** Implementation Complete (v0.1.0)  
> **Author:** Tycho Project  
> **Created:** 2026-03-25  
> **Updated:** 2026-03-26  
> **Target:** SolidJS **1.9.x**, TypeScript 5.x  
> **Location:** `packages/solid-tree/` within the tycho-v1 monorepo

---

## 1. Motivation

### The Problem

SolidJS has no production-quality tree view component. The existing options all fall short for a file manager:

| Package                      | Issue                                                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `@zag-js/tree-view`          | "Focus first, act second" state machine — first click only focuses, second click selects. Unfixable without forking. |
| `@kobalte`                   | Basic disclosure/accordion, not a navigable tree with selection                                                      |
| `@solid-primitives/treeview` | Does not exist as a published package                                                                                |
| React ports                  | Cannot be used in SolidJS                                                                                            |
| None                         | Nothing purpose-built with virtualization, DnD, and file system semantics                                            |

### The Vision

Build the tree view component that file managers deserve — the SolidJS equivalent of `react-arborist`, but designed from the ground up for:

- **Electron/Tauri desktop apps** (cross-platform, native-feeling)
- **Large filesystems** (50K+ nodes via virtualization)
- **Rich node rendering** (icons, badges, git status, permissions)
- **Full keyboard accessibility** (WAI-ARIA 1.2 Tree Pattern)
- **Drag-and-drop** (move, copy, reorder across tree instances)

### What Makes This Different

No existing tree package — in any UI framework — combines all of:

1. ✅ Single-click immediate selection (no "focus-then-act" model)
2. ✅ Virtualized rendering (TanStack Virtual) for huge directories
3. ✅ Independent caret vs. label click semantics
4. ✅ Async/lazy loading with loading states per-node
5. ✅ Full WAI-ARIA keyboard navigation (not just tab stops)
6. ✅ Pluggable icon system with file-extension awareness
7. ✅ Drag-and-drop with cross-tree support (dual-pane file managers)
8. ✅ Cross-platform path normalization (Windows, macOS, Linux)
9. ✅ Git status and permission badge overlays
10. ✅ Headless — you control 100% of the rendering

---

## 2. Package Scope

### What This Package Is

A **headless, framework-native SolidJS** tree view. "Headless" means:

- Zero CSS shipped
- Zero icon assets shipped
- You provide all node rendering
- Bring your own design system

### What This Package Is Not

- A file browser widget (that's Tycho's `FileTree.tsx` built on top of this)
- An opinionated design system component
- A React port

---

## 3. Architecture

### Layer Model

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Consumer Application                          │
│                     (Tycho's FileTree.tsx)                          │
├─────────────────────────────────────────────────────────────────────┤
│                    Component Layer (Optional)                         │
│              <TreeView> / <VirtualTreeView>                          │
│            (Convenience wrappers — you can skip these)              │
├─────────────────────────────────────────────────────────────────────┤
│                       Addon Layer (Optional)                          │
│         createTreeKeyboard | createTreeDnd | createTreeIcons         │
├─────────────────────────────────────────────────────────────────────┤
│                        Core Layer (Required)                          │
│              createTreeState | flattenTree | types                   │
└─────────────────────────────────────────────────────────────────────┘
```

### Reactive Model

The core uses **SolidJS signals only** — no stores, no context (unless the consumer needs it):

```
rootNode signal ──► flattenTree() ──► visibleNodes[] (flat sorted list)
                                           │
                    expandedPaths set ──────┘

visibleNodes[] ──► @tanstack/solid-virtual ──► renders only visible DOM rows

Click events ──► expandNode() / collapseNode() / selectNode()
                      │
                      ▼
              expandedPaths / selectedPaths signals updated
              ► SolidJS re-renders affected rows only
```

---

## 4. File & Package Structure

```
packages/solid-tree/
│
├── package.json                   ← package manifest
├── tsconfig.json                  ← TypeScript config
├── vite.config.ts                 ← build config (library mode)
├── README.md
├── CHANGELOG.md
│
├── src/
│   ├── index.ts                   ← public API (re-exports everything below)
│   │
│   ├── core/
│   │   ├── types.ts               ← all shared types/interfaces
│   │   ├── flattenTree.ts         ← tree → visible flat list
│   │   ├── createTreeState.ts     ← main headless state primitive
│   │   ├── createTreeSelection.ts ← selection state (single/multi/range)
│   │   └── pathUtils.ts           ← cross-platform path normalization
│   │
│   ├── components/
│   │   ├── TreeView.tsx           ← non-virtualized wrapper component
│   │   ├── VirtualTreeView.tsx    ← virtualized wrapper (TanStack Virtual)
│   │   └── TreeNode.tsx           ← default unstyled node (caret + label)
│   │
│   └── addons/
│       ├── createTreeKeyboard.ts  ← WAI-ARIA keyboard navigation
│       ├── createTreeDnd.ts       ← drag-and-drop (solid-dnd integration)
│       └── createTreeIcons.ts     ← file extension → icon resolver
│
└── tests/
    ├── flattenTree.test.ts
    ├── createTreeState.test.ts
    ├── createTreeSelection.test.ts
    ├── createTreeKeyboard.test.ts
    └── pathUtils.test.ts
```

---

## 5. Core Types (`src/core/types.ts`)

```typescript
// The shape of a single tree node — consumer defined
export type TreeNode<T = unknown> = {
  id: string;
  data: T; // arbitrary consumer data
  children?: TreeNode<T>[];
  childrenLoaded?: boolean; // for async/lazy loading
  isLeaf?: boolean; // true = never has children
  isDisabled?: boolean; // grayed out, not interactive
};

// A flattened visible node (output of flattenTree)
export type VisibleNode<T = unknown> = {
  node: TreeNode<T>;
  depth: number;
  parentId: string | null;
  index: number; // position in flat visible list
  isExpanded: boolean;
  isSelected: boolean;
  isFocused: boolean;
  hasChildren: boolean;
  canExpand: boolean; // hasChildren && !isExpanded
};

// Config passed to createTreeState
export type TreeConfig<T = unknown> = {
  // Data
  rootNode: () => TreeNode<T>; // reactive signal accessor

  // Node shape helpers
  nodeToChildren?: (node: TreeNode<T>) => TreeNode<T>[] | undefined;
  nodeIsLeaf?: (node: TreeNode<T>) => boolean;
  nodeIsDisabled?: (node: TreeNode<T>) => boolean;

  // Initial state
  defaultExpanded?: string[]; // node ids to start expanded
  defaultSelected?: string[]; // node ids to start selected

  // Selection behavior
  selectionMode?: "none" | "single" | "multi";
  expandOnSelect?: boolean; // auto-expand when label is clicked

  // Async loading
  onExpand?: (node: TreeNode<T>) => void | Promise<void>;
  onCollapse?: (node: TreeNode<T>) => void;
  onSelect?: (nodes: TreeNode<T>[]) => void;
  onActivate?: (node: TreeNode<T>) => void; // Enter key or double-click

  // Sorting
  sortChildren?: (a: TreeNode<T>, b: TreeNode<T>) => number;
};

// Return value of createTreeState
export type TreeState<T = unknown> = {
  // Reactive state getters
  visibleNodes: () => VisibleNode<T>[];
  expandedIds: () => Set<string>;
  selectedIds: () => Set<string>;
  focusedId: () => string | null;

  // Actions
  expandNode: (id: string) => void;
  collapseNode: (id: string) => void;
  toggleNode: (id: string) => void;
  selectNode: (id: string, options?: SelectOptions) => void;
  focusNode: (id: string) => void;
  activateNode: (id: string) => void;
  expandAll: () => void;
  collapseAll: () => void;

  // Queries
  getNodeById: (id: string) => TreeNode<T> | undefined;
  getVisibleNodeByIndex: (index: number) => VisibleNode<T> | undefined;
  isExpanded: (id: string) => boolean;
  isSelected: (id: string) => boolean;
  isFocused: (id: string) => boolean;

  // Scroll/focus helpers
  scrollToNode: (id: string) => void;
};

export type SelectOptions = {
  extend?: boolean; // Shift+Click — range select
  toggle?: boolean; // Ctrl+Click — multi-select toggle
};

// Node loading state (for async)
export type NodeLoadState = "idle" | "loading" | "ready" | "error";

// Drag-and-drop target descriptor
export type DropTarget<T = unknown> = {
  node: TreeNode<T>;
  position: "before" | "into" | "after";
};

// Icon resolver function type
export type IconResolver<T = unknown> = (
  node: TreeNode<T>,
  state: { expanded: boolean; selected: boolean },
) => IconDefinition;

export type IconDefinition = {
  type: "emoji" | "svg" | "component" | "url";
  value: string | Component;
};
```

---

## 6. Core Primitive: `createTreeState`

### Signature

```typescript
function createTreeState<T>(config: TreeConfig<T>): TreeState<T>;
```

### Internal Implementation Plan

`createTreeState` manages three pieces of reactive state:

```typescript
const [expandedIds, setExpandedIds] = createSignal<Set<string>>(
  new Set(config.defaultExpanded ?? []),
);

const [selectedIds, setSelectedIds] = createSignal<Set<string>>(
  new Set(config.defaultSelected ?? []),
);

const [focusedId, setFocusedId] = createSignal<string | null>(null);
```

The critical derived computation is `visibleNodes` — a flattened view of the tree respecting expansion state:

```typescript
const visibleNodes = createMemo(() =>
  flattenTree(config.rootNode(), expandedIds(), config),
);
```

### `flattenTree` Algorithm

```
function flattenTree(root, expandedIds, config):
  result = []

  function walk(node, depth, parentId):
    // Skip root itself, start with children
    for child in getChildren(node):
      if child.isDisabled and config.skipDisabled:
        continue

      visibleNode = {
        node: child,
        depth: depth,
        parentId: parentId,
        isExpanded: expandedIds.has(child.id),
        hasChildren: getChildren(child).length > 0 OR not childrenLoaded,
        ...
      }
      result.push(visibleNode)

      if expandedIds.has(child.id):
        walk(child, depth + 1, child.id)

  walk(root, 0, null)
  return result
```

**Key property:** `flattenTree` is a pure function with no side effects. It's called inside `createMemo`, so SolidJS caches the result and only recomputes when `rootNode()` or `expandedIds()` changes. This is O(visible nodes) per recompute.

---

## 7. Component Layer

### `<TreeView>` — Non-Virtualized

```tsx
type TreeViewProps<T> = {
  state: TreeState<T>;
  nodeRenderer: (node: VisibleNode<T>, state: TreeState<T>) => JSXElement;
  class?: string;
  style?: JSX.CSSProperties;
};

function TreeView<T>(props: TreeViewProps<T>): JSXElement {
  return (
    <div
      role="tree"
      aria-label={props["aria-label"]}
      class={props.class}
      style={props.style}
      tabIndex={0}
    >
      <For each={props.state.visibleNodes()}>
        {(visibleNode) => props.nodeRenderer(visibleNode, props.state)}
      </For>
    </div>
  );
}
```

### `<VirtualTreeView>` — Virtualized

Uses `@tanstack/solid-virtual` to only render visible rows:

```tsx
type VirtualTreeViewProps<T> = TreeViewProps<T> & {
  estimatedRowHeight?: number; // default: 28px
  overscan?: number; // default: 10 rows
  scrollRef?: Ref<HTMLDivElement>;
};

function VirtualTreeView<T>(props: VirtualTreeViewProps<T>): JSXElement {
  let containerRef: HTMLDivElement;

  const virtualizer = createVirtualizer({
    get count() {
      return props.state.visibleNodes().length;
    },
    getScrollElement: () => containerRef,
    estimateSize: () => props.estimatedRowHeight ?? 28,
    overscan: props.overscan ?? 10,
  });

  return (
    <div ref={containerRef!} style={{ overflow: "auto", height: "100%" }}>
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          position: "relative",
        }}
      >
        <For each={virtualizer.getVirtualItems()}>
          {(virtualItem) => {
            const visibleNode = props.state.visibleNodes()[virtualItem.index];
            return (
              <div
                style={{
                  position: "absolute",
                  top: `${virtualItem.start}px`,
                  width: "100%",
                  height: `${virtualItem.size}px`,
                }}
              >
                {props.nodeRenderer(visibleNode, props.state)}
              </div>
            );
          }}
        </For>
      </div>
    </div>
  );
}
```

### `<TreeNode>` — Default Unstyled Node (Convenience)

Provides sensible default structure without any styling:

```tsx
type TreeNodeProps<T> = {
  node: VisibleNode<T>;
  state: TreeState<T>;
  indentSize?: number; // px per depth level, default: 14
  label?: (node: VisibleNode<T>) => JSXElement;
  icon?: IconResolver<T>;
};
```

Renders:

```
[ indent ] [ caret or spacer ] [ icon ] [ label ]
```

---

## 8. Keyboard Navigation Addon

### WAI-ARIA 1.2 Tree Pattern

| Key        | Action                                                 |
| ---------- | ------------------------------------------------------ |
| `↓`        | Move focus to next visible node                        |
| `↑`        | Move focus to previous visible node                    |
| `→`        | If collapsed: expand. If expanded: move to first child |
| `←`        | If expanded: collapse. If collapsed: move to parent    |
| `Home`     | Move focus to first node                               |
| `End`      | Move focus to last visible node                        |
| `Enter`    | Activate focused node (triggers `onActivate`)          |
| `Space`    | Select/deselect focused node                           |
| `Ctrl+A`   | Select all (multi-select mode only)                    |
| `F2`       | Begin rename (if enabled)                              |
| `Delete`   | Delete selected (if enabled, fires `onDelete`)         |
| `*`        | Expand all siblings of focused node                    |
| Type-ahead | Accumulate chars, jump to first matching label         |

### Implementation

```typescript
function createTreeKeyboard<T>(
  state: TreeState<T>,
  options?: {
    onDelete?: (nodes: TreeNode<T>[]) => void;
    onRename?: (node: TreeNode<T>) => void;
    typeAheadDelay?: number; // ms before type-ahead resets, default: 500
  },
): {
  treeProps: () => JSX.HTMLAttributes<HTMLElement>; // spread onto the tree container
};
```

The addon returns props to spread onto the container `<div role="tree">`. Internally it tracks a type-ahead buffer that resets after `typeAheadDelay` ms of inactivity.

---

## 9. Drag-and-Drop Addon

Built on `@thisbeyond/solid-dnd` (already in the project's `package.json`).

```typescript
function createTreeDnd<T>(
  state: TreeState<T>,
  options: {
    canDrag?: (node: TreeNode<T>) => boolean;
    canDrop?: (source: TreeNode<T>[], target: DropTarget<T>) => boolean;
    onDrop: (source: TreeNode<T>[], target: DropTarget<T>) => void;
    dragPreview?: (nodes: TreeNode<T>[]) => JSXElement;
    openFolderDelay?: number; // ms to hover-expand a folder, default: 600
  },
): {
  draggables: DraggableMap; // map of node id → draggable props
  droppables: DroppableMap; // map of node id → droppable props
  dropIndicator: () => DropTarget<T> | null; // current hover target
};
```

### Drop Indicator Visual Positions

```
┌────────────────────────┐
│  ──── before line ──── │  ← insert before node
│  📁 Folder Name        │  ← drop into (hover highlight)
│  ──── after line ────  │  ← insert after node
└────────────────────────┘
```

### Multi-Pane Support

For dual-pane file managers, two tree instances can share a DnD context:

```typescript
const dndContext = createTreeDndContext();   // shared between panes

const leftTree = createTreeDnd(leftState, { context: dndContext, ... });
const rightTree = createTreeDnd(rightState, { context: dndContext, ... });
```

---

## 10. Icon Resolver Addon

```typescript
function createFileIconResolver(options?: {
  custom?: Record<string, IconDefinition>; // override built-in mappings
  folderIcons?: {
    closed: IconDefinition;
    open: IconDefinition;
    empty: IconDefinition;
    loading: IconDefinition;
  };
  unknownFile?: IconDefinition;
}): IconResolver<FileTreeNode>;
```

### Built-In Extension Mappings (Curated)

| Category   | Extensions                              | Icon    |
| ---------- | --------------------------------------- | ------- |
| TypeScript | `.ts`, `.tsx`, `.d.ts`                  | 🔷      |
| JavaScript | `.js`, `.jsx`, `.mjs`, `.cjs`           | 📜      |
| JSON       | `.json`, `.jsonc`                       | `{}`    |
| Markdown   | `.md`, `.mdx`                           | 📝      |
| Image      | `.png`, `.jpg`, `.gif`, `.svg`, `.webp` | 🖼      |
| Video      | `.mp4`, `.webm`, `.mov`                 | 🎬      |
| Audio      | `.mp3`, `.wav`, `.ogg`, `.flac`         | 🎵      |
| Archive    | `.zip`, `.tar`, `.gz`, `.7z`            | 📦      |
| PDF        | `.pdf`                                  | 📕      |
| Config     | `.env`, `.yaml`, `.toml`, `.ini`        | ⚙️      |
| Shell      | `.sh`, `.bash`, `.zsh`, `.fish`         | 🐚      |
| Rust       | `.rs`                                   | 🦀      |
| Python     | `.py`                                   | 🐍      |
| Go         | `.go`                                   | 🐹      |
| Folder     | (any directory)                         | 📁 / 📂 |

The icon system is fully **swappable** — consumers can pass any SVG icon library (Lucide, Phosphor, Heroicons, etc.) as the backing renderer.

---

## 11. Cross-Platform Path Utilities

```typescript
// src/core/pathUtils.ts

// Normalize any path to forward-slash form
function normalizePath(path: string): string;

// Get the filename/directory name from a path
function getBasename(path: string): string;

// Get the parent directory path
function getDirname(path: string): string;

// Get the file extension (lowercase, without dot)
function getExtension(path: string): string;

// Join path segments (handles mixed separators)
function joinPaths(...segments: string[]): string;

// Check if a path is hidden (Unix dotfile or Windows hidden)
function isHiddenName(name: string, platform: "windows" | "unix"): boolean;

// Detect path platform from the path itself
function detectPlatform(path: string): "windows" | "unix";

// Sort items in OS-native order
function nativeSort(a: string, b: string, platform: "windows" | "unix"): number;
```

---

## 12. Click Interaction Contract

This is the explicit behavior specification that zag-js violated:

| User Action                      | Expected Behavior                    | Notes                                             |
| -------------------------------- | ------------------------------------ | ------------------------------------------------- |
| Click label (any focus state)    | Select node + call `onSelect`        | Immediate, first click                            |
| Click caret (any focus state)    | Toggle expand/collapse               | Immediate, first click, `e.stopPropagation()`     |
| Click label (collapsed node)     | Select + expand                      | Auto-expand controlled by `expandOnSelect` option |
| Click label (expanded, selected) | Re-select (re-fires `onSelect`)      | Allows refreshing directory contents              |
| Double-click label               | Call `onActivate`                    | Opens file, navigates into directory, etc.        |
| Right-click label                | Context menu                         | Consumers wire this up                            |
| Ctrl+Click                       | Toggle selection (multi-select mode) |                                                   |
| Shift+Click                      | Range select (multi-select mode)     |                                                   |

### Contrast with zag-js Behavior

| User Action                     | zag-js                   | @tycho/solid-tree           |
| ------------------------------- | ------------------------ | --------------------------- |
| 1st click on unfocused node     | Focus only, no selection | Select + expand immediately |
| 2nd click on node               | Select + expand          | Re-select (idempotent)      |
| Click caret while other focused | Focuses first            | Toggles immediately         |

---

## 13. Accessibility Specification

### Required ARIA Attributes

```html
<!-- Container -->
<div role="tree" aria-label="File explorer" aria-multiselectable="true">
  <!-- Branch node (expandable) -->
  <div
    role="treeitem"
    aria-expanded="true | false"
    aria-selected="true | false"
    aria-level="1"
    aria-setsize="10"
    aria-posinset="3"
    aria-disabled="true | false"
    tabindex="-1 | 0"
  >
    ← 0 only for focused node

    <!-- Children group -->
    <div role="group">
      <!-- child treeitems... -->
    </div>
  </div>

  <!-- Leaf node (no children) -->
  <div
    role="treeitem"
    aria-selected="true | false"
    aria-level="2"
    tabindex="-1"
  ></div>
</div>
```

### Focus Management

- Exactly **one** node has `tabIndex={0}` at any time (roving tabindex pattern)
- All other nodes have `tabIndex={-1}`
- The focused node (`focusedId` signal) may differ from selected nodes
- `Tab` key moves focus OUT of the tree to the next focusable element in the page

---

## 14. Consumer API — Full Example

```tsx
import {
  createTreeState,
  createTreeKeyboard,
  VirtualTreeView,
  createFileIconResolver,
} from "@tycho/solid-tree";
import type { TreeNode } from "@tycho/solid-tree";

type FileNode = {
  name: string;
  path: string;
  isDirectory: boolean;
  gitStatus?: "modified" | "added" | "deleted" | "untracked";
};

const iconResolver = createFileIconResolver();

function MyFileTree() {
  const [root, setRoot] = createSignal<TreeNode<FileNode>>({ ... });

  const tree = createTreeState<FileNode>({
    rootNode: root,
    nodeToChildren: (n) => n.data.isDirectory ? n.children : undefined,
    selectionMode: "single",
    expandOnSelect: true,

    onExpand: async (node) => {
      const entries = await loadDirectory(node.data.path);
      updateChildren(node.id, entries);
    },

    onSelect: ([node]) => {
      if (node) navigate(node.data.path);
    },

    onActivate: (node) => {
      if (!node.data.isDirectory) openFile(node.data.path);
    },
  });

  const keyboard = createTreeKeyboard(tree, {
    onDelete: (nodes) => confirmAndDelete(nodes),
    onRename: (node) => beginRename(node),
  });

  return (
    <VirtualTreeView
      state={tree}
      estimatedRowHeight={28}
      {...keyboard.treeProps()}
      nodeRenderer={(visibleNode) => (
        <div
          role="treeitem"
          aria-expanded={visibleNode.isExpanded}
          aria-selected={visibleNode.isSelected}
          aria-level={visibleNode.depth + 1}
          tabIndex={visibleNode.isFocused ? 0 : -1}
          style={{ "padding-left": `${visibleNode.depth * 14}px` }}
          class={`tree-row ${visibleNode.isSelected ? "selected" : ""}`}
        >
          {/* Caret */}
          <Show when={visibleNode.canExpand} fallback={<span class="spacer" />}>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); tree.toggleNode(visibleNode.node.id); }}
            >
              {visibleNode.isExpanded ? "▾" : "▸"}
            </button>
          </Show>

          {/* Icon */}
          <FileIcon node={visibleNode.node} resolver={iconResolver} />

          {/* Label */}
          <span
            onClick={() => tree.selectNode(visibleNode.node.id)}
            onDblClick={() => tree.activateNode(visibleNode.node.id)}
          >
            {visibleNode.node.data.name}
          </span>

          {/* Git badge */}
          <Show when={visibleNode.node.data.gitStatus}>
            <GitBadge status={visibleNode.node.data.gitStatus!} />
          </Show>
        </div>
      )}
    />
  );
}
```

---

## 15. Implementation Phases

### Phase 1 — Core State (Foundation) ✅ Complete

**Files:** `types.ts`, `flattenTree.ts`, `createTreeState.ts`, `createTreeSelection.ts`

Deliverable: `createTreeState()` works with the custom renderer in Tycho's `FileTree.tsx`. Single-click selection and expand/collapse are fully reactive.

Acceptance criteria:

- [x] Click label → immediate `onSelect` on first click regardless of prior focus
- [x] Click caret → immediate expand/collapse on first click
- [x] `visibleNodes()` reactively updates when expand/collapse state changes
- [x] `expandNode` / `collapseNode` / `toggleNode` update state correctly
- [x] Node children appear/disappear based on `expandedIds`

---

### Phase 2 — Virtualization ✅ Complete

**File:** `VirtualTreeView.tsx` + `@tanstack/solid-virtual` dependency

Deliverable: 10,000+ node directories render smoothly at 60fps.

Acceptance criteria:

- [x] Only visible rows are in the DOM
- [x] Scroll performance is smooth with 50K nodes in tree
- [x] `scrollToNode(id)` expands ancestors and scrolls into view
- [x] No layout shift on expand/collapse

---

### Phase 3 — Keyboard Navigation ✅ Complete

**File:** `createTreeKeyboard.ts`

Acceptance criteria:

- [x] All WAI-ARIA Tree keyboard patterns implemented
- [x] Type-ahead navigation works (typing "Doc" jumps to "Documents")
- [x] Screen reader announces node labels, expanded state, level
- [x] Roving tabindex correctly set to focused node only
- [x] `Tab` key exits tree to next page element

> **Note (Session 8):** DOM focus management was also fixed in `FileTree.tsx` so that
> clicking a node or a Quick Access button moves native browser focus to the
> `[data-solid-tree]` container, enabling immediate arrow-key navigation.

---

### Phase 4 — Multi-Select ✅ Complete

**File:** `createTreeSelection.ts` (extended)

Acceptance criteria:

- [x] Ctrl+Click toggles individual nodes in/out of selection
- [x] Shift+Click selects a range from anchor to target
- [x] `Ctrl+A` selects all visible nodes
- [x] `onSelect` receives array of all selected nodes

---

### Phase 5 — Drag-and-Drop ✅ Complete

**File:** `createTreeDnd.ts`

Acceptance criteria:

- [x] Nodes can be dragged and dropped within the same tree
- [x] Drop indicator shows insert position (before/into/after)
- [x] Hovering over a collapsed folder expands it after 600ms
- [x] Multi-select drag moves all selected nodes
- [x] Cross-tree DnD works between two `<VirtualTreeView>` instances
- [x] `canDrag` / `canDrop` callbacks are respected

---

### Phase 6 — Icon System ✅ Complete

**File:** `createTreeIcons.ts`

Acceptance criteria:

- [x] 20+ file extensions have built-in icon definitions
- [x] Custom overrides work per-extension
- [x] Folder icons change based on expanded/collapsed/empty/loading state
- [x] Icon resolver is pluggable (Lucide, Phosphor, emoji, SVG URL)

---

### Phase 7 — Integration into Tycho ✅ Complete

**File:** `src/mainview/components/FileTree.tsx` (updated)

Replace the current custom renderer with `createTreeState` + `VirtualTreeView`.

Acceptance criteria:

- [x] All existing behaviors preserved
- [x] Quick access section unchanged
- [x] Lazy-loading of directory children unchanged
- [x] Prefetch logic unchanged
- [x] Performance measurably better on large directories

---

### Phase 8 — Package & Publish ⚠️ Partial

- [x] Library build output (ESM + CJS + type declarations)
- [x] README with API reference and usage examples
- [x] Unit tests for all core functions (`vitest`) — 148/148 passing
- [ ] Published to npm (or Tycho's private registry) — pending registry auth
- [x] Peer dependencies declared: `solid-js`, `@tanstack/solid-virtual`

---

## 16. Dependencies

### Runtime Peer Dependencies

| Package                   | Version | Role                                            |
| ------------------------- | ------- | ----------------------------------------------- |
| `solid-js`                | `^1.9`  | Framework (peer dep — consumer provides)        |
| `@tanstack/solid-virtual` | `^3.x`  | Virtualization (required for `VirtualTreeView`) |
| `@thisbeyond/solid-dnd`   | `^0.7`  | DnD (optional/addon only)                       |

### Dev Dependencies

| Package      | Role             |
| ------------ | ---------------- |
| `vitest`     | Unit test runner |
| `vite`       | Library build    |
| `typescript` | Type checking    |

---

## 17. Versioning & Compatibility

- **SolidJS:** `>=1.8.0` — uses `createSignal`, `createMemo`, `For`, `Show`
- **TypeScript:** `>=5.0` — uses generics, `satisfies`, template types
- **Node.js:** `>=18` — for build tooling only
- **Browsers:** All evergreen browsers + Electron + Tauri WebView

---

## 18. Resolved Decisions

These questions were raised and answered before implementation began.

### 1. SolidJS Version: 1.9.x ✅

**Decision:** Build on SolidJS **1.9.x** (currently `1.9.3` in Tycho). Do **not** use SolidJS 2.0 beta.

**Rationale:**

- Tycho's full app stack (Electrobun, Vite, Lucide, solid-split, @thisbeyond/solid-dnd) is validated against 1.9.x only
- SolidJS 2.0 is in beta (2.0.0-beta.4 as of 2026-03-25) — APIs may still shift before RC
- Our tree component uses only fundamental primitives (`createSignal`, `createMemo`, `For`, `Show`) — these are unchanged in 2.0
- **Migration path to 2.0 is trivial when 2.0 reaches stable:** update `peerDependencies` from `"^1.9"` to `"^1.9 || ^2.0"` and recompile

**SolidJS 2.0 changes that do NOT affect this package:**

- New compilation model (no-clone) — zero code changes, just recompile
- `createAsync` replacing `createResource` — we don't use `createResource`
- Store and context API changes — we use only signals

**peerDependencies target:**

```json
{
  "peerDependencies": {
    "solid-js": ">=1.9.0 <2.0.0"
  }
}
```

When 2.0 reaches RC/stable and ecosystem confirms support, bump to `">=1.9.0"`.

---

### 2. Monorepo Location ✅

**Decision:** `packages/solid-tree/` within the existing `tycho-v1` monorepo.

**Rationale:** Developing in lock-step with Tycho lets us immediately test the package against a real consumer (Tycho's `FileTree.tsx`). When ready to open-source, extract to its own repo.

**Root `package.json` workspaces** will need to be configured — see Section 19.

---

### 3. npm Scope ✅

**Decision:** `@tycho/solid-tree` for now (Tycho-branded, private).

When published publicly, evaluate `solid-filetree` as the public name (more discoverable in the SolidJS ecosystem).

---

### 4. Default Node Renderer CSS ✅

**Decision:** Zero default CSS. `<TreeNode>` outputs semantic class names (e.g. `file-tree-node`, `file-tree-caret`) so consumers can target them, but ships zero styles. Consumers use their own CSS or Tailwind.

---

### 5. Range Select Anchor ✅

**Decision:** Classic anchor behavior — Shift+Click always extends from the original selection anchor, not the most recently clicked node. (Same as macOS Finder and Windows Explorer.)

---

### 6. Rename In-Place ✅

**Decision:** Left to consumers. The component fires `onRename(node)` via keyboard (`F2`) or double-click on the label. The consumer renders an `<input>` inline. No built-in rename widget shipped.

---

## 19. Monorepo Setup

### Required Changes to `tycho-v1` Root

The root `package.json` needs a `workspaces` field to recognize `packages/solid-tree` as a local package:

```json
{
  "name": "tycho-v1",
  "private": true,
  "workspaces": ["packages/*"]
}
```

> **Note:** This requires switching the root package manager from `bun` to bun's workspace mode (bun already supports workspaces natively in `bun.lock`).

### Local Package Dependency in Tycho

After scaffolding `packages/solid-tree`, add it to Tycho's dependencies:

```json
{
  "dependencies": {
    "@tycho/solid-tree": "workspace:*"
  }
}
```

### `packages/solid-tree/package.json` (Initial)

```json
{
  "name": "@tycho/solid-tree",
  "version": "0.1.0",
  "type": "module",
  "description": "Headless, virtualized, accessible tree view component for SolidJS",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "require": "./dist/index.cjs",
      "types": "./dist/index.d.ts"
    }
  },
  "scripts": {
    "build": "vite build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "peerDependencies": {
    "solid-js": ">=1.9.0 <2.0.0"
  },
  "peerDependenciesMeta": {
    "@tanstack/solid-virtual": { "optional": true },
    "@thisbeyond/solid-dnd": { "optional": true }
  },
  "devDependencies": {
    "solid-js": "^1.9.3",
    "@tanstack/solid-virtual": "^3.0.0",
    "@thisbeyond/solid-dnd": "^0.7.5",
    "vite": "^6.0.3",
    "vite-plugin-solid": "^2.11.0",
    "vitest": "^2.0.0",
    "typescript": "^5.7.2"
  }
}
```

### `packages/solid-tree/vite.config.ts` (Library Mode)

```typescript
import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import { resolve } from "path";

export default defineConfig({
  plugins: [solid()],
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "SolidTree",
      formats: ["es", "cjs"],
      fileName: (format) => `index.${format === "es" ? "js" : "cjs"}`,
    },
    rollupOptions: {
      external: ["solid-js", "solid-js/web", "solid-js/store"],
      output: {
        globals: {
          "solid-js": "SolidJS",
        },
      },
    },
  },
});
```

### `packages/solid-tree/tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "jsxImportSource": "solid-js",
    "strict": true,
    "declaration": true,
    "declarationDir": "./dist",
    "outDir": "./dist",
    "lib": ["ESNext", "DOM"],
    "types": ["vitest/globals"]
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

---

## 20. Current Tycho Codebase State

> This section documents what already exists in Tycho that this package will replace and integrate with. **Read this before starting the new task.**

### What Already Exists

#### `src/mainview/components/FileTree.tsx`

The current working tree component. It was built as a **temporary replacement** after removing `@zag-js/tree-view`. It implements the core expand/collapse/select behavior correctly using plain SolidJS signals.

**What it does well (preserve these behaviors):**

- Single-click on label → selects directory, shows file listing in main area
- Single-click on caret → toggles expand/collapse (independent of label click)
- Lazy-loads children on expand via `loadDirectoryChildren()`
- Uses `directoryCache.ts` to avoid redundant network/IPC calls
- Prefetches visible collapsed directories in the background
- Supports a "Quick Access" panel (pinned folders, drives, cloud) at the top
- Pinned items show an inline tree when clicked

**What it lacks (this package will add):**

- Virtualization (no `@tanstack/solid-virtual` yet — needed for large dirs)
- Keyboard navigation
- Multi-select
- Drag-and-drop
- File icons

#### `src/mainview/state/directoryCache.ts`

LRU-style cache for directory listings. Functions:

- `getOrLoadDirectory(path, options)` — fetch and cache directory listing
- `peekDirectory(path)` — read cache without triggering a load
- `prefetchDirectories(paths, options)` — background prefetch
- `clearDirectory(path)` — invalidate cache entry

The `@tycho/solid-tree` package does **not** replace this — it remains the data layer. The tree package only handles UI state (expand/collapse/selection).

#### `src/mainview/state/filesystemClient.ts`

IPC client for talking to the Bun backend. Provides:

- `getDefaultTreeRoot()` → default root path for the OS
- `getQuickAccessItems(os)` → pinned folders, drives, OneDrive, etc.
- `listDirectory(path)` → returns `FileSystemEntry[]`

#### `src/shared/filesystemRpc.ts`

Shared types for filesystem IPC:

```typescript
type FileSystemEntry = {
  name: string;
  path: string;
  isDirectory: boolean;
  size?: number;
  modified?: Date;
};

type DefaultTreeRoot = {
  path: string;
  label: string;
  os: "windows" | "macos" | "linux";
};

type QuickAccessItem = {
  path: string;
  label: string;
  category: "pinned" | "drives" | "cloud";
  isDirectory: boolean;
  exists: boolean;
};
```

#### `package.json` (root)

Currently installed relevant deps:

```json
{
  "dependencies": {
    "@thisbeyond/solid-dnd": "^0.7.5",
    "@zag-js/solid": "^1.37.0",
    "@zag-js/tree-view": "^1.37.0",
    "lucide-solid": "^1.0.0"
  }
}
```

**Note:** `@zag-js/solid` and `@zag-js/tree-view` are still listed as dependencies but are **no longer imported anywhere** in the codebase. They should be removed when `@tycho/solid-tree` Phase 7 (integration) is complete.

### CSS Classes in Use

The existing `FileTree.tsx` uses these class names (in `src/mainview/app.css`). The `@tycho/solid-tree` package ships zero CSS, but Tycho's `FileTree.tsx` (Phase 7 consumer) should continue using these names:

| Class                      | Element                         |
| -------------------------- | ------------------------------- |
| `file-tree-shell`          | Outermost wrapper               |
| `file-tree-root`           | Tree root container             |
| `file-tree-label`          | Tree root label                 |
| `file-tree-list`           | Tree node list                  |
| `file-tree-node`           | Individual node row             |
| `file-tree-branch`         | Branch node (expandable)        |
| `file-tree-leaf`           | Leaf node                       |
| `file-tree-branch-control` | Clickable row area              |
| `file-tree-trigger`        | Caret expand button             |
| `file-tree-caret`          | Caret icon `▸`                  |
| `file-tree-caret-expanded` | Rotated caret when expanded     |
| `file-tree-caret-spacer`   | Empty spacer for leaf alignment |
| `file-tree-name`           | Node label text                 |

---

## 21. New Task Kickoff Guide

> **Start here when beginning the implementation task.** This guide provides everything a new AI session needs to build `@tycho/solid-tree` without losing context.

### Project Context

You are working in the **tycho-v1** monorepo — a cross-platform desktop file manager built with:

- **Electrobun** (Electron-like runtime using Bun + WebKit)
- **SolidJS 1.9.3** (frontend UI)
- **Vite 6** (build tool)
- **TypeScript 5.7**
- **Bun** (runtime and package manager)

The codebase is at `/home/richard/dev/tycho-v1`.

### What You Are Building

A new npm package: `@tycho/solid-tree` — a headless, virtualized, accessible tree view for SolidJS. This package will live at `packages/solid-tree/` in the monorepo and will eventually replace the temporary tree renderer in `src/mainview/components/FileTree.tsx`.

### Files to Read First

Before writing any code, read these files for context:

1. `docs/plans/solid-tree-component.design.md` — **this document** — full specification
2. `src/mainview/components/FileTree.tsx` — the current tree implementation you will eventually replace (Phase 7)
3. `src/mainview/state/directoryCache.ts` — the data cache layer (your package does NOT replace this)
4. `src/shared/filesystemRpc.ts` — shared IPC types

### Phase 1 Scope (Start Here)

Your first task is **Phase 1 only**: scaffold the package structure and implement the core state primitive.

**Deliverables for Phase 1:**

1. `packages/solid-tree/package.json`
2. `packages/solid-tree/tsconfig.json`
3. `packages/solid-tree/vite.config.ts`
4. `packages/solid-tree/src/index.ts`
5. `packages/solid-tree/src/core/types.ts`
6. `packages/solid-tree/src/core/flattenTree.ts`
7. `packages/solid-tree/src/core/createTreeState.ts`
8. `packages/solid-tree/src/core/createTreeSelection.ts`
9. `packages/solid-tree/tests/flattenTree.test.ts`
10. `packages/solid-tree/tests/createTreeState.test.ts`

**Do NOT implement in Phase 1:** virtualization, keyboard navigation, DnD, icons, or the Tycho integration. Only core state + types + tests.

### Key Design Constraints

1. **No third-party tree state library** — everything built on SolidJS signals only
2. **`flattenTree` must be a pure function** — called inside `createMemo`, no side effects
3. **Click behavior is immediate** — no "focus first, then act" model (see Section 12 for the full interaction contract)
4. **Generics throughout** — `TreeNode<T>`, `TreeState<T>`, etc. The consumer provides their own node data type
5. **Peer dependency, not bundled** — `solid-js` is declared as a peer dep, not bundled into the output
6. **SolidJS 1.9.x only** — do NOT use SolidJS 2.0 APIs

### Important: How `flattenTree` Works

`flattenTree` takes the root node and the set of expanded IDs and returns a **flat array** of `VisibleNode` objects in the order they should appear in the UI (depth-first, respecting expansion). This flat list is what gets passed to `@tanstack/solid-virtual` (Phase 2) to virtualize.

The `VisibleNode` for each entry includes `depth`, `parentId`, `isExpanded`, `isSelected`, `isFocused`, `hasChildren`, `canExpand` — everything a node renderer needs without having to query state separately.

### Type Mapping: Current FileTree.tsx → @tycho/solid-tree

The current `FileTreeNode` type in `FileTree.tsx` maps to the new `TreeNode<T>` type as follows:

| Current `FileTreeNode`      | New `TreeNode<T>`                    |
| --------------------------- | ------------------------------------ |
| `id: string`                | `id: string`                         |
| `label: string`             | `data.name: string` (consumer's `T`) |
| `isDirectory: boolean`      | determined by `nodeIsLeaf` config    |
| `children?: FileTreeNode[]` | `children?: TreeNode<T>[]`           |
| `childrenLoaded?: boolean`  | `childrenLoaded?: boolean`           |

### Running the Package

From the monorepo root:

```bash
# Install dependencies (including new workspace)
bun install

# Typecheck the package
cd packages/solid-tree && bun run typecheck

# Run tests
cd packages/solid-tree && bun run test

# Build
cd packages/solid-tree && bun run build
```

### Suggested Prompt for This Task

> "Build `@tycho/solid-tree` Phase 1 as described in `docs/plans/solid-tree-component.design.md`. Scaffold `packages/solid-tree/` with package.json, tsconfig, vite config, and implement `src/core/types.ts`, `src/core/flattenTree.ts`, `src/core/createTreeState.ts`, and `src/core/createTreeSelection.ts`. Include unit tests for `flattenTree` and `createTreeState`. Use SolidJS 1.9.x only. Do not implement virtualization, keyboard nav, DnD, or icons yet."

---

## 22. Platform Support

### Target Operating Systems

`@tycho/solid-tree` is built for the platforms that **Electrobun** targets. Electrobun uses a WebKit-based WebView on each OS, meaning the tree renders in an embedded browser — not Node.js, not a full Chromium install.

| Platform    | OS Versions                           | WebView Engine        | Notes                                          |
| ----------- | ------------------------------------- | --------------------- | ---------------------------------------------- |
| **macOS**   | 12 Monterey+                          | WebKit (WKWebView)    | Primary development platform                   |
| **Windows** | 10 (1903+), 11                        | WebKit via Electrobun | Path separator `\`, drive letters `C:\`        |
| **Linux**   | Ubuntu 22.04+, Fedora 38+, Debian 12+ | WebKit (WebKitGTK)    | Paths always `/`, may run under Wayland or X11 |

> **No browser/web support required.** This is a desktop-only component. We do not need to support Firefox, Chrome, Safari web contexts, or SSR. This simplifies our WebView targeting significantly.

### Per-Platform Behavioral Considerations

| Feature               | macOS                        | Windows                                   | Linux                         |
| --------------------- | ---------------------------- | ----------------------------------------- | ----------------------------- |
| **Path separator**    | `/`                          | `\` (normalize to `/`)                    | `/`                           |
| **Drive roots**       | `/` single root              | `C:\`, `D:\` multiple roots               | `/` single root               |
| **Hidden files**      | `.dotfiles`                  | Windows hidden attribute (not name-based) | `.dotfiles`                   |
| **Sort order**        | Case-insensitive, dirs first | Case-insensitive, dirs first              | Case-sensitive (ext4 default) |
| **Keyboard modifier** | `⌘` (Meta) for multi-select  | `Ctrl` for multi-select                   | `Ctrl` for multi-select       |
| **Context menu key**  | Right-click                  | Right-click + menu key                    | Right-click                   |
| **Symlinks**          | Common                       | Less common, junction points              | Common                        |

### Platform Detection in `pathUtils.ts`

The `detectPlatform()` utility inspects the path string itself (presence of drive letter + `\`) rather than `navigator.platform` or `process.platform`, so the tree can correctly display paths from **any** OS even when running on a different host (useful for remote/SSH scenarios in the future).

```typescript
// Detects from the path format, not the current OS
detectPlatform("C:\\Users\\Alice"); // → "windows"
detectPlatform("/home/alice"); // → "unix"
detectPlatform("/Users/alice"); // → "unix"  (macOS)
```

### Multi-Select Modifier Key

The keyboard modifier for multi-select is platform-aware:

```typescript
// In createTreeKeyboard.ts
const isMultiSelectKey = (e: KeyboardEvent): boolean =>
  navigator.platform.startsWith("Mac") ? e.metaKey : e.ctrlKey;
```

This matches native OS behavior: `⌘+Click` on macOS, `Ctrl+Click` on Windows/Linux.

---

## 23. Theming Architecture (Post-MVP)

> **Status: Planned, not in scope for MVP.** The package ships zero styles for v0.x. Theming infrastructure will be added in a future minor version without breaking the public API.

### MVP Approach (v0.x)

The package ships **zero CSS**. Consumers style everything themselves via:

- Tailwind utility classes applied directly in `nodeRenderer`
- CSS targeting the semantic class names documented in Section 20
- Inline `style` props on rendered elements

This is intentional and correct for MVP — it gives consumers 100% control with zero opinion.

### Future Theming Design (v1.x)

When theming is added, it will use **CSS custom properties (variables)** as the theming layer. This approach:

- Requires zero JavaScript changes to implement
- Works with all CSS build tools (vanilla CSS, Tailwind, CSS-in-JS)
- Is compatible with the OS-level `prefers-color-scheme` media query
- Allows runtime theme switching without re-renders

#### Planned CSS Variable Namespace

All variables will be scoped under `--solid-tree-*` to avoid collisions:

```css
/* packages/solid-tree/src/themes/base.css  (future) */
[data-solid-tree] {
  /* Layout */
  --solid-tree-indent-size: 14px;
  --solid-tree-row-height: 28px;
  --solid-tree-row-gap: 0px;

  /* Colors — node row */
  --solid-tree-row-bg: transparent;
  --solid-tree-row-bg-hover: rgba(0, 0, 0, 0.05);
  --solid-tree-row-bg-selected: rgba(0, 100, 255, 0.15);
  --solid-tree-row-bg-focused: rgba(0, 100, 255, 0.1);

  /* Colors — text */
  --solid-tree-text-color: inherit;
  --solid-tree-text-color-selected: inherit;
  --solid-tree-text-color-disabled: rgba(0, 0, 0, 0.3);

  /* Colors — caret */
  --solid-tree-caret-color: currentColor;
  --solid-tree-caret-color-hover: currentColor;

  /* Colors — drop indicator */
  --solid-tree-drop-line-color: #0078d4;
  --solid-tree-drop-into-bg: rgba(0, 120, 212, 0.1);

  /* Border */
  --solid-tree-focus-ring: 0 0 0 2px rgba(0, 100, 255, 0.4);

  /* Icons */
  --solid-tree-icon-size: 16px;
  --solid-tree-icon-gap: 4px;
}
```

#### Pre-Built Theme Files (Planned)

```
packages/solid-tree/src/themes/
├── base.css         ← variable definitions only, no actual styles
├── default.css      ← the "Tycho default" light theme
├── dark.css         ← dark mode overrides
├── macos.css        ← macOS Finder-inspired (rounded selection, blur)
├── windows.css      ← Windows Explorer-inspired (full-width selection bar)
└── high-contrast.css ← WCAG AAA high contrast
```

Consumers opt in to a theme by importing it:

```typescript
// In your app — future API
import "@tycho/solid-tree/themes/dark.css";
```

Or using `data-solid-tree-theme` attribute for runtime switching:

```html
<div data-solid-tree-theme="dark">
  <!-- VirtualTreeView renders here -->
</div>
```

#### Theme-Safe Implementation Guidelines

Even though we ship zero styles now, the implementation must be **theme-ready** from day one:

1. **Class names must be semantic and stable** — class names like `file-tree-node`, `file-tree-caret` must not change between versions (they are part of the public API for styling)

2. **No hardcoded colors or sizes** — If and when the default `<TreeNode>` component gains any styling, it must use CSS variables, never hardcoded hex values or px values

3. **`data-*` attributes for state** — Use `data-selected`, `data-expanded`, `data-focused`, `data-disabled` attributes on node elements (in addition to ARIA attributes). These make CSS selectors clean:

   ```css
   /* Clean theme targeting */
   .file-tree-node[data-selected="true"] { ... }
   .file-tree-node[data-expanded="true"] > .file-tree-caret { ... }
   ```

4. **`data-solid-tree` root attribute** — The container `<div role="tree">` will have `data-solid-tree` set, allowing theme CSS to scope to the component without class name conflicts

#### Example `data-*` Attribute Output (Future)

```html
<div role="tree" data-solid-tree data-solid-tree-theme="default">
  <div
    role="treeitem"
    class="file-tree-node file-tree-branch"
    data-selected="true"
    data-expanded="false"
    data-focused="true"
    data-disabled="false"
    data-depth="1"
    tabindex="0"
  >
    <button class="file-tree-trigger" data-caret>▸</button>
    <span class="file-tree-name">Documents</span>
  </div>
</div>
```

### What This Means for Phase 1 Implementation

**Do now (theme-ready foundations):**

- Use the semantic class names from the CSS class table in Section 20
- Add `data-selected`, `data-expanded`, `data-focused`, `data-disabled`, `data-depth` attributes to rendered nodes
- Add `data-solid-tree` to the container element

**Defer to post-MVP:**

- Actual CSS variable definitions
- Pre-built theme files
- `TreeThemeProvider` component
- Runtime theme switching API

_End of Design Document_
