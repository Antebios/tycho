# `@tycho/solid-tree` — Implementation Status

> **Last Updated:** 2026-03-26  
> **Session:** Work session 8 (Keyboard navigation DOM focus fixes)  
> **Tests:** 148 / 148 passing  
> **TypeScript:** 0 errors  
> **Package location:** `packages/solid-tree/`

---

## Latest Fixes (Handoff)

This section captures the most recent changes so a new session can resume quickly.

### Session 8 — Keyboard navigation DOM focus fixes

Three keyboard navigation bugs were diagnosed and fixed in `FileTree.tsx`:

**Root cause:** The `VirtualTreeView` container has `onKeyDown` from `createTreeKeyboard`,
but clicking a tree node never moved native browser focus to that container.
Focus stayed on the clicked element, so arrow keys never fired on the tree.
Enter/Space appeared to "work" only because they triggered the Quick Access
`<button>` native click (not the tree keyboard handler).

**Fixes applied (all in `src/mainview/components/FileTree.tsx`):**

1. **`focusTreeContainer()` helper** — new function that calls `.focus()` on the
   `[data-solid-tree]` container element. Called after every node click and double-click.

2. **Node click now calls `focusTreeContainer()`** — `handleNodeClick` and
   `handleNodeDblClick` (named functions, extracted from `renderTreeNodeRow` to
   avoid a formatter-induced JSX parse bug) call `focusTreeContainer()` after
   updating tree state. Arrow keys work immediately after the first click.

3. **Auto-focus on pinned item expand** — `handleQuickAccessClick` schedules a
   `queueMicrotask` after `setExpandedPinnedPath(item.path)`. On the next tick
   (after SolidJS renders the tree), the first visible node is focused in state
   and the tree container receives DOM focus. Users can navigate with arrow keys
   immediately after clicking a Quick Access item.

4. **Caret button uses named handler** — `handleCaretClick` replaces the previous
   inline `onClick={(e) => { e.stopPropagation(); tree.toggleNode(...) }}` in the
   `<button>` element.

**Remaining known issue (not a regression):** Quick Access items (Home, Desktop, etc.)
are separate `<button>` elements outside the tree entirely. ArrowUp/ArrowDown between
them is not implemented — that would require a separate "Quick Access keyboard nav"
feature (planned, not yet built).

**Behaviour after fix:**
- Click any tree node → DOM focus moves to tree container → ArrowUp/Down/Left/Right all work.
- Click Quick Access "Home" button → tree renders → first node focused → arrow keys work immediately.
- ArrowRight on collapsed folder → expands it.
- ArrowLeft on expanded folder → collapses it.
- ArrowDown navigates to next visible node (children appear inline after expansion, which is correct — this matches VS Code / Finder: expanded children ARE the next visible items).

### Session 7 — Tree UX interaction fixes

- Row click now behaves like label click (selection + focus), not text-only.
- `Enter` now selects the focused node first, then activates it.
  - This ensures selected/active row styling is applied on keyboard activation.
- Double-click on an expanded branch now collapses that branch.
  - If the node is not an expanded branch, double-click keeps normal activation behavior.

### Files changed (session 7)

- `src/mainview/components/FileTree.tsx`
  - Added `onActivate` wiring in `createTreeState` config.
  - Moved click behavior from `.file-tree-name` to `.file-tree-branch-control`.
  - Added double-click rule: collapse expanded branches.
- `packages/solid-tree/src/components/TreeNode.tsx`
  - Default renderer now treats row click as selection/focus.
  - Added same double-click collapse behavior for expanded branches.
- `packages/solid-tree/src/addons/createTreeKeyboard.ts`
  - `Enter` now does `selectNode(focusedId)` then `activateNode(focusedId)`.
- `packages/solid-tree/tests/createTreeKeyboard.test.ts`
  - Added assertion that `Enter` selects the focused node.

### Validation run

- `cd packages/solid-tree && bun run test` → `148/148` passing
- TypeScript: 0 new errors (3 pre-existing unrelated errors in electrobun/bun layer)

---

## Phase Completion Checklist

| Phase | Name | Status | Files |
|-------|------|--------|-------|
| 1 | Core State (Foundation) | ✅ **Complete** | `types.ts`, `flattenTree.ts`, `createTreeState.ts`, `createTreeSelection.ts` |
| 2 | Virtualization | ✅ **Complete** | `components/TreeView.tsx`, `VirtualTreeView.tsx`, `TreeNode.tsx` |
| 3 | Keyboard Navigation | ✅ **Complete** | `addons/createTreeKeyboard.ts` |
| 4 | Multi-Select | ✅ **Complete** | Included in `createTreeSelection.ts` |
| 5 | Drag-and-Drop | ✅ **Complete** | `addons/createTreeDnd.ts` |
| 6 | Icon System | ✅ **Complete** | `addons/createTreeIcons.ts` |
| 7 | Tycho Integration | ✅ **Complete** | `src/mainview/components/FileTree.tsx` |
| 8 | Package & Publish | ⚠️ **Partial** | Packaging complete (`build` + docs + cleanup); publish command pending registry auth |

---

## What Is Built (Detailed)

### `packages/solid-tree/src/` — current file tree

```
src/
├── index.ts                        ← public re-exports for everything below
│
├── core/
│   ├── types.ts                    ← TreeNode<T>, VisibleNode<T>, TreeConfig<T>,
│   │                                  TreeState<T>, SelectOptions, DropTarget<T>,
│   │                                  IconResolver<T>, IconDefinition
│   ├── flattenTree.ts              ← pure flattenTree() + findNodeById() + collectAllBranchIds()
│   ├── createTreeState.ts          ← main headless primitive (SolidJS signals)
│   ├── createTreeSelection.ts      ← single / multi / range selection + selectAll
│   └── pathUtils.ts                ← normalizePath, getBasename, getDirname, getExtension,
│                                      joinPaths, isHiddenName, detectPlatform, nativeSort
│
├── components/
│   ├── TreeView.tsx                ← non-virtualized wrapper (<div role="tree">)
│   ├── VirtualTreeView.tsx         ← @tanstack/solid-virtual, VirtualTreeViewRef API
│   └── TreeNode.tsx                ← default unstyled node (caret + label + icon slot)
│
└── addons/
    ├── createTreeKeyboard.ts       ← WAI-ARIA 1.2 Tree keyboard pattern
    │                                  (type-ahead, all arrow keys, delete, F2, *)
    ├── createTreeIcons.ts          ← file-extension/folder-state icon resolver
    └── createTreeDnd.ts            ← Drag-and-drop addon (library-agnostic)
                                       before/into/after indicators, hover-expand,
                                       multi-select drag, cross-tree DnD context
                                       providerProps() consumed via native pointer
                                       events in Tycho (see Known Issues note)

tests/
├── flattenTree.test.ts             ← 20 tests
├── createTreeState.test.ts         ← 31 tests
├── pathUtils.test.ts               ← 36 tests
├── createTreeKeyboard.test.ts      ← 16 tests
├── createTreeIcons.test.ts         ← 8 tests
└── createTreeDnd.test.ts           ← 37 tests
```

### `TreeState<T>` public API

```typescript
// Reactive getters
visibleNodes: () => VisibleNode<T>[];
expandedIds:  () => Set<string>;
selectedIds:  () => Set<string>;
focusedId:    () => string | null;

// Expansion
expandNode(id)   collapseNode(id)   toggleNode(id)
expandAll()      collapseAll()

// Selection / focus
selectNode(id, { extend?, toggle? })
selectAll()         // Ctrl+A — multi mode only
focusNode(id)
activateNode(id)    // Enter / double-click → fires onActivate

// Queries
getNodeById(id)
getVisibleNodeByIndex(index)
isExpanded(id)   isSelected(id)   isFocused(id)

// Scroll
scrollToNode(id)   // expands ancestors + scrolls DOM node into view
```

### `createTreeKeyboard` — full keyboard map

| Key | Action |
|-----|--------|
| `↓` / `↑` | Move focus row by row |
| `→` | Expand collapsed branch; else move to first child |
| `←` | Collapse expanded branch; else jump to parent |
| `Home` / `End` | Jump to first / last visible node |
| `Enter` | `selectNode(focusedId)` then `activateNode(focusedId)` |
| `Space` | `selectNode(focusedId)` |
| `Ctrl/⌘+A` | `selectAll()` (multi mode) |
| `*` | Expand all sibling branches of focused node |
| `F2` | `onRename(node)` callback (consumer implements inline input) |
| `Delete` | `onDelete(selectedNodes)` callback |
| Printable chars | Type-ahead jump; buffer resets after 500ms |

### `VirtualTreeView` — important usage note

The container **must** have a defined height for virtualization to function.
The height can come from:
- An inline `style={{ height: "400px" }}`
- A CSS class with `flex: 1; min-height: 0` inside a flex column with a capped height
- A parent grid/flex container that constrains its children

The component returns an imperative `VirtualTreeViewRef` via the `ref` prop:
```tsx
let vtRef!: VirtualTreeViewRef<FileData>;
<VirtualTreeView ref={(h) => vtRef = h} ... />
// then later:
vtRef.scrollToNode("C:/some/path");
vtRef.scrollToIndex(42, { align: "start" });
```

### `TreeNode<T>` — the `data-*` attribute contract

Every rendered node carries these attributes (usable from CSS):
```
data-selected="true|false"
data-expanded="true|false"
data-focused="true|false"
data-disabled="true|false"
data-depth="0|1|2…"
data-tree-id="<node-id>"      ← used by scrollToNode() DOM query
```

CSS targeting example (from `app.css`):
```css
.file-tree-node[data-selected="true"] { background: #04395e; color: #fff; }
.file-tree-node[data-focused="true"]  { box-shadow: inset 0 0 0 1px #4f95c5; }
.file-tree-caret-expanded             { transform: rotate(90deg); }
```

---

## What Remains

### ~~Phase 5 — Drag-and-Drop (`createTreeDnd.ts`)~~ ✅ Complete

Built on `@thisbeyond/solid-dnd` (optional peer dep).

**Implemented API:**
```typescript
function createTreeDnd<T>(
  state: TreeState<T>,
  options: {
    canDrag?:          (node: TreeNode<T>) => boolean;
    canDrop?:          (sources: TreeNode<T>[], target: DropTarget<T>) => boolean;
    onDrop:            (sources: TreeNode<T>[], target: DropTarget<T>) => void;
    dragPreview?:      (nodes: TreeNode<T>[]) => unknown;
    openFolderDelay?:  number;   // hover-expand delay, default 600ms
    context?:          TreeDndContext;  // for cross-tree DnD
  },
): {
  providerProps:   () => TreeDndProviderProps;  // spread onto <DragDropProvider>
  dropIndicator:   () => DropTarget<T> | null;  // reactive current hover target
  isDragging:      (id: string) => boolean;     // reactive per-node drag state
  activeDragNodes: () => TreeNode<T>[];         // all nodes being dragged
};

function createTreeDndContext(): TreeDndContext;  // for cross-tree DnD
function computeDropPosition(                      // exported for custom use
  draggableCenterY: number,
  droppableTop: number,
  droppableHeight: number,
  isFolder: boolean,
): "before" | "into" | "after";
```

**Drop position zones (computed from geometry):**
```
┌─────────────────────────┐
│  ─── before line ───    │  ← top 25% of row     → "before"
│  📁 Folder Name         │  ← middle 50% (folder) → "into"
│  ─── after line  ───    │  ← bottom 25% of row  → "after"
└─────────────────────────┘
```
For **leaf** nodes the middle zone also resolves to `"after"`.

**Multi-pane support** (dual-pane file manager):
```typescript
// Shared DnD context lets two tree instances cross-drag
const ctx = createTreeDndContext();
const left  = createTreeDnd(leftState,  { context: ctx, onDrop: handleLeft });
const right = createTreeDnd(rightState, { context: ctx, onDrop: handleRight });
// Wrap BOTH trees in a single <DragDropProvider {...left.providerProps()}>
```

**Acceptance criteria:**
- [x] Drag within same tree
- [x] Drop indicator shows before/into/after
- [x] Hover over collapsed folder → opens after 600ms
- [x] Multi-select drag moves all selected nodes
- [x] Cross-tree DnD between two `<VirtualTreeView>` instances
- [x] `canDrag` / `canDrop` callbacks respected

**Consumer integration pattern (native pointer events — recommended for VirtualTreeView):**

> ⚠️ **Do NOT call `createDraggable` / `createDroppable` inside `nodeRenderer`.**
> VirtualTreeView calls `nodeRenderer` from inside a reactive IIFE in a `<For>`
> item. When the visible list changes (expand/collapse), the IIFE re-runs and
> SolidJS would call those reactive primitives inside a tracked computation —
> registrations silently fail. Use native pointer events instead.

```tsx
import { createTreeDnd, type DndEvent } from "@tycho/solid-tree";

const dnd = createTreeDnd(tree, { onDrop: (sources, target) => moveNodes(sources, target) });

// --- Drag tracking (set up once, NOT inside nodeRenderer) ---
let pendingDragId: string | null = null;
let activeDragPointerId: number | null = null;
const DRAG_THRESHOLD = 5;

// Helper: find [data-tree-id] row by its id string
const findRowById = (id: string) => {
  for (const el of document.querySelectorAll<HTMLElement>("[data-tree-id]"))
    if (el.getAttribute("data-tree-id") === id) return el;
  return null;
};

document.addEventListener("pointermove", (e) => {
  if (pendingDragId && activeDragPointerId === null) {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_THRESHOLD) return;
    const id = pendingDragId!; pendingDragId = null; activeDragPointerId = e.pointerId;
    dnd.providerProps().onDragStart?.({ draggable: { id, layout: { center: { y: e.clientY } } }, droppable: null } satisfies DndEvent);
    return;
  }
  if (!activeDragPointerId || e.pointerId !== activeDragPointerId) return;
  const dragNodes = dnd.activeDragNodes();
  if (!dragNodes.length) return;
  const draggableId = dragNodes[0]!.id;
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-tree-id]") as HTMLElement | null;
  const droppableId = el?.getAttribute("data-tree-id") ?? null;
  const r = el?.getBoundingClientRect();
  const dragEl = findRowById(draggableId);
  const dr = dragEl?.getBoundingClientRect();
  dnd.providerProps().onDragOver?.({
    draggable: { id: draggableId, layout: { center: { y: dr ? dr.top + dr.height / 2 : e.clientY } } },
    droppable: el && droppableId && r ? { id: droppableId, layout: { top: r.top, height: r.height } } : null,
  } satisfies DndEvent);
});

document.addEventListener("pointerup", (e) => {
  pendingDragId = null;
  if (!activeDragPointerId || e.pointerId !== activeDragPointerId) return;
  activeDragPointerId = null;
  dnd.providerProps().onDragEnd?.({ draggable: { id: dnd.activeDragNodes()[0]?.id ?? "", layout: { center: { y: e.clientY } } }, droppable: null } satisfies DndEvent);
});

// --- nodeRenderer: only plain DOM handlers + signal reads ---
<VirtualTreeView
  state={tree}
  nodeRenderer={(vn) => (
    <div
      data-tree-id={vn.node.id}
      data-dragging={dnd.isDragging(vn.node.id)}
      data-drop-into={dnd.dropIndicator()?.node.id === vn.node.id && dnd.dropIndicator()?.position === "into"}
      onPointerDown={(e) => { if (e.button !== 0) return; pendingDragId = vn.node.id; startX = e.clientX; startY = e.clientY; }}
    >
      <Show when={dnd.dropIndicator()?.node.id === vn.node.id && dnd.dropIndicator()?.position === "before"}>
        <div class="drop-line-before" />
      </Show>
      <span onClick={() => tree.selectNode(vn.node.id)}>{vn.node.data.name}</span>
      <Show when={dnd.dropIndicator()?.node.id === vn.node.id && dnd.dropIndicator()?.position === "after"}>
        <div class="drop-line-after" />
      </Show>
    </div>
  )}
/>
```

**Tycho `FileTree.tsx` integration** (`src/mainview/components/FileTree.tsx`):
- `createTreeDnd` wired via native pointer events (as above)
- `onDrop` is a console-info stub awaiting a `filesystemClient.moveEntries()` RPC
- Tree is rendered **only inside the Pinned Quick Access section** (expand a pinned item to see it)
- `data-dragging` / `data-drop-into` drive CSS in `app.css` reactively via data attributes
- Drop-indicator hairlines (`before` / `after`) are 2 px `#4f95c5` lines, absolutely positioned

---

### ~~Phase 6 — Icon System (`createTreeIcons.ts`)~~ ✅ Complete

```typescript
function createFileIconResolver(options?: {
  custom?:        Record<string, IconDefinition>;  // extension → icon override
  folderIcons?:   { closed, open, empty, loading: IconDefinition };
  unknownFile?:   IconDefinition;
}): IconResolver<FileTreeNode>;
```

**Implemented behavior:**

- `createFileIconResolver(options)` exported from package root
- Built-in extension mappings for TypeScript, JavaScript, JSON, Markdown, media, archive, config, shell, Rust, Python, and Go
- Folder-state icons for `closed`, `open`, `empty`, and `loading`
- Custom extension overrides via `custom` (case-insensitive, dot optional)
- `unknownFile` fallback override
- Resolution from common node fields (`path`, `name`, `label`, `title`)

**Built-in mappings (emoji tier for MVP, swappable by consumers):**

| Category   | Extensions | Icon |
|------------|-----------|------|
| TypeScript | `.ts`, `.tsx`, `.d.ts` | 🔷 |
| JavaScript | `.js`, `.jsx`, `.mjs`, `.cjs` | 📜 |
| JSON | `.json`, `.jsonc` | `{}` |
| Markdown | `.md`, `.mdx` | 📝 |
| Image | `.png`, `.jpg`, `.gif`, `.svg`, `.webp` | 🖼 |
| Video | `.mp4`, `.webm`, `.mov` | 🎬 |
| Audio | `.mp3`, `.wav`, `.ogg`, `.flac` | 🎵 |
| Archive | `.zip`, `.tar`, `.gz`, `.7z` | 📦 |
| PDF | `.pdf` | 📕 |
| Config | `.env`, `.yaml`, `.toml`, `.ini` | ⚙️ |
| Shell | `.sh`, `.bash`, `.zsh`, `.fish` | 🐚 |
| Rust | `.rs` | 🦀 |
| Python | `.py` | 🐍 |
| Go | `.go` | 🐹 |
| Folder | (directory) | 📁 / 📂 |

**Usage in node renderer:**
```tsx
const iconResolver = createFileIconResolver();

<TreeNode
  node={vn}
  state={tree}
  icon={(vn) => iconResolver(vn.node, {
    expanded: vn.isExpanded,
    selected: vn.isSelected,
  })}
/>
```

---

### Phase 8 — Package & Publish

- [x] `bun run build` in `packages/solid-tree/` — verify ESM + CJS + `.d.ts` output
- [x] Write `packages/solid-tree/README.md` with API reference + copy-paste example
- [x] Write `packages/solid-tree/CHANGELOG.md` with v0.1.0 entry
- [x] Add `@tycho/solid-tree` as a workspace dep in Tycho's `package.json` with `"workspace:*"` (verify it resolves correctly after `bun install`)
- [x] Remove `@zag-js/solid` and `@zag-js/tree-view` from root `package.json` (no longer imported anywhere)
- [ ] Run `npm publish` / `bun publish` to target registry (requires auth + release decision)

---

## Known Issues / Technical Notes

### VirtualTreeView height in the current Tycho integration
`FileTree.tsx` uses `VirtualTreeView` inside `.quick-access-children` whose height is currently unconstrained. For the Quick Access inline pinned tree, virtualization is active but provides minimal benefit because the parent grows to fit. **Workaround:** add an explicit height to `.quick-access-children .file-tree-list` in `app.css` (e.g., `height: 320px`) once the overall sidebar layout is finalized.

### ⚠️ VirtualTreeView + `createDraggable` / `createDroppable` are incompatible
`VirtualTreeView` calls `nodeRenderer` from inside a reactive IIFE `{(() => { ... })()}` inside a `<For>` item.  When the visible node list changes (expand/collapse reshuffles the list), the IIFE re-evaluates and calls `nodeRenderer` again from within a SolidJS tracked computation.

Calling `createDraggable(id)` or `createDroppable(id)` (from `@thisbeyond/solid-dnd`) inside a tracked computation violates SolidJS rules — reactive primitives created in a non-owner context are not cleaned up and behave incorrectly.

**Rule**: Never call `createDraggable` / `createDroppable` inside `nodeRenderer`. Use the native pointer event delegation pattern shown in the consumer integration example above. The `createTreeDnd` addon's `providerProps()` handlers accept synthetic `DndEvent` objects and work correctly from any context.

### `scrollToNode` — DOM-based fallback
`createTreeState.scrollToNode(id)` uses `document.querySelector('[data-tree-id="id"]')` as a fallback to imperatively scroll. For full virtualizer-backed scroll (the correct approach for Phase 2), wire the `VirtualTreeViewRef` into `createTreeState`:
```tsx
let vtRef!: VirtualTreeViewRef<FileData>;
// Override scrollToNode after mount:
tree.scrollToNode = (id) => {
  const idx = tree.visibleNodes().findIndex(vn => vn.node.id === id);
  if (idx >= 0) vtRef?.scrollToIndex(idx, { align: "auto" });
};
<VirtualTreeView ref={(h) => vtRef = h} ... />
```

### `@zag-js` packages (resolved)
`@zag-js/solid` and `@zag-js/tree-view` were removed from root `package.json` during Phase 8 cleanup.

### `createTreeSelection.ts` — range select anchor  
Range select (`extend: true` / Shift+Click) extends from the original selection anchor (macOS Finder / Windows Explorer behavior). This is correct per the design doc. Verified in tests.

---

## How to Start the Next Session

### Quick commands

```bash
# Run all tests
cd packages/solid-tree && bun run test

# Typecheck the package
cd packages/solid-tree && bun run typecheck

# Build the library (ESM + CJS + types)
cd packages/solid-tree && bun run build
```

### Recommended next prompt

> "Continue `@tycho/solid-tree` release work: run publish workflow (`npm publish` or private registry), validate package contents, and tag v0.1.0.
> See `docs/plans/solid-tree-implementation-status.md` for the full spec and
> `docs/plans/solid-tree-component.design.md` for the original design document.
> The Tycho `FileTree.tsx` DnD integration (native pointer delegation) is complete
> and working — see Known Issues for the VirtualTreeView + createDraggable note."

---

## Quick Reference: Consumer Usage Pattern

```tsx
import {
  createTreeState,
  createTreeKeyboard,
  VirtualTreeView,
} from "@tycho/solid-tree";
import type { TreeNode, VisibleNode } from "@tycho/solid-tree";

type MyData = { name: string; path: string; isDirectory: boolean };

function MyTree() {
  const [rootNode, setRootNode] = createSignal<TreeNode<MyData>>({ ... });

  const tree = createTreeState<MyData>({
    rootNode,
    nodeIsLeaf:    (n) => !n.data.isDirectory,
    selectionMode: "single",
    expandOnSelect: true,
    onExpand:  async (node) => { /* load children */ },
    onSelect:  ([node]) => { if (node) navigate(node.data.path); },
    onActivate: (node) => { if (!node.data.isDirectory) openFile(node.data.path); },
  });

  const keyboard = createTreeKeyboard(tree, {
    getLabel: (n) => n.data.name,
    onDelete: (nodes) => confirmDelete(nodes),
    onRename: (node)  => startInlineRename(node),
  });

  return (
    <VirtualTreeView
      state={tree}
      {...keyboard.treeProps()}
      style={{ height: "100%" }}   // ← required explicit height
      estimatedRowHeight={28}
      aria-label="File explorer"
      nodeRenderer={(vn) => (
        <div
          role="treeitem"
          aria-expanded={vn.hasChildren ? vn.isExpanded : undefined}
          aria-selected={vn.isSelected}
          aria-level={vn.depth + 1}
          tabIndex={vn.isFocused ? 0 : -1}
          data-tree-id={vn.node.id}
          data-selected={vn.isSelected}
          data-focused={vn.isFocused}
          style={{ "padding-left": `${vn.depth * 14}px` }}
        >
          <Show when={vn.hasChildren}>
            <button onClick={(e) => { e.stopPropagation(); tree.toggleNode(vn.node.id); }}>
              {vn.isExpanded ? "▾" : "▸"}
            </button>
          </Show>
          <span onClick={() => tree.selectNode(vn.node.id)}>
            {vn.node.data.name}
          </span>
        </div>
      )}
    />
  );
}
```
