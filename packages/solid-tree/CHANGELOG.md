# Changelog

All notable changes to this package are documented in this file.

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
