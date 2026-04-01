# @tycho/solid-tree

Headless, virtualized, accessible tree view primitives for SolidJS.

- SolidJS-native reactive state (`createTreeState`)
- Optional virtualized renderer (`VirtualTreeView`)
- Keyboard navigation addon (`createTreeKeyboard`)
- Drag-and-drop addon (`createTreeDnd`)
- File/folder icon resolver addon (`createFileIconResolver`)

## Installation

```bash
bun add @tycho/solid-tree solid-js @tanstack/solid-virtual
```

If you use drag-and-drop, also install:

```bash
bun add @thisbeyond/solid-dnd
```

## Quick Start

```tsx
import { createSignal, Show } from "solid-js";
import {
  createTreeState,
  createTreeKeyboard,
  VirtualTreeView,
  createFileIconResolver,
} from "@tycho/solid-tree";
import type { TreeNode } from "@tycho/solid-tree";

type FileData = {
  name: string;
  path: string;
  isDirectory: boolean;
};

export function FileTreeExample() {
  const [root] = createSignal<TreeNode<FileData>>({
    id: "root",
    data: { name: "root", path: "/", isDirectory: true },
    childrenLoaded: true,
    children: [
      {
        id: "/src",
        data: { name: "src", path: "/src", isDirectory: true },
        childrenLoaded: true,
        children: [
          {
            id: "/src/main.ts",
            data: { name: "main.ts", path: "/src/main.ts", isDirectory: false },
            isLeaf: true,
          },
        ],
      },
    ],
  });

  const tree = createTreeState<FileData>({
    rootNode: root,
    nodeIsLeaf: (node) => !node.data.isDirectory,
    selectionMode: "single",
    expandOnSelect: true,
  });

  const keyboard = createTreeKeyboard(tree, {
    getLabel: (node) => node.data.name,
  });

  const resolveIcon = createFileIconResolver<FileData>();

  return (
    <VirtualTreeView
      state={tree}
      {...keyboard.treeProps()}
      aria-label="File explorer"
      style={{ height: "320px" }}
      estimatedRowHeight={28}
      nodeRenderer={(vn) => {
        const icon = resolveIcon(vn.node, {
          expanded: vn.isExpanded,
          selected: vn.isSelected,
        });

        return (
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
            onClick={() => tree.selectNode(vn.node.id)}
          >
            <Show when={vn.hasChildren}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  tree.toggleNode(vn.node.id);
                }}
              >
                {vn.isExpanded ? "▾" : "▸"}
              </button>
            </Show>
            <span>{typeof icon.value === "string" ? icon.value : "📄"}</span>
            <span>{vn.node.data.name}</span>
          </div>
        );
      }}
    />
  );
}
```

## API

### Core

- `createTreeState<T>(config)`
- `createTreeSelection<T>(state, options?)`
- `flattenTree<T>(root, expandedIds, config?)`

### Components

- `TreeView<T>(props)`
- `VirtualTreeView<T>(props)`
- `TreeNodeRenderer<T>(props)`

### Addons

- `createTreeKeyboard<T>(state, options?)`
- `createTreeDnd<T>(state, options)`
- `createTreeDndContext()`
- `createFileIconResolver<T>(options?)`

## Build

From this package directory:

```bash
bun run build
```

Build output:

- `dist/index.js` (ESM)
- `dist/index.cjs` (CommonJS)
- `dist/index.d.ts` (Type declarations)

## License

Internal Tycho package (license to be decided before public publication).
