# Changelog

All notable changes to this package are documented in this file.

## 0.2.0 - 2026-04-10

### Changed

- **`TreeView`**: Double-click is now detected via synthetic timing on the stable container element rather than the native `dblclick` DOM event. This fixes SolidJS reactive remounting causing `dblclick` to silently not fire when node state changes between the two clicks (e.g. focus/select on first click remounts the row element).
- **`TreeNode`**: Removed dead `onLabelDblClick` prop — the native `onDblClick` handler that invoked it was removed as part of the synthetic double-click fix. Consumers who need custom double-click behavior should use `onNodeDblClick` on `TreeView` instead.
- **`TreeNode`**: All click handlers (`handleLabelClick`, `handleCaretClick`) now call `focusTreeContainer` to focus the `[data-solid-tree]` ancestor, ensuring keyboard navigation is immediately available after any mouse interaction.
- **`TreeNode`**: Caret click now also calls `state.focusNode` so the focused indicator tracks the expanded/collapsed node.

### Added

- **`TreeViewProps.onNodeDblClick`**: New optional callback on `TreeView` called on every synthetic double-click, after the default toggle/activate action. Return `false` to suppress the default behavior.

### Fixed

- Keyboard navigation (↑/↓/←/→, Home, End) now works reliably after any mouse interaction because focus is always moved to the tree container on click.
- Double-click expand/collapse on directory nodes now works in the Tauri WebView, which has the same remount issue as browser-based SolidJS apps.

## 0.1.0 - 2026-03-26

### Added

- Core tree state primitives: `createTreeState`, `createTreeSelection`, `flattenTree`.
- Components: `TreeView`, `VirtualTreeView`, and default `TreeNode` renderer.
- Keyboard addon: `createTreeKeyboard` (WAI-ARIA tree interactions, type-ahead).
- Drag-and-drop addon: `createTreeDnd`, `createTreeDndContext`, `computeDropPosition`.
- Icon addon: `createFileIconResolver` with extension mapping and folder-state icons.
- Cross-platform path utilities: normalize/join/sort/hidden-file helpers.
- Unit test suite across core, keyboard, dnd, path utils, and icon resolver.

### Packaging

- Library output for ESM (`dist/index.js`) and CJS (`dist/index.cjs`).
- Type declarations output (`dist/index.d.ts`) via TypeScript declaration build step.
- Publish metadata (`files`, exports ordering) and `prepublishOnly` validation script.
