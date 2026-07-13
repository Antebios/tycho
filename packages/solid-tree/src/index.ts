/**
 * @tycho/solid-tree — public API
 *
 * Headless, virtualized, accessible tree view for SolidJS.
 *
 * ## Quick start
 *
 * ```tsx
 * import {
 *   createTreeState,
 *   createTreeKeyboard,
 *   VirtualTreeView,
 *   TreeNode,
 * } from "@tycho/solid-tree";
 * import type { TreeNode as TreeNodeType } from "@tycho/solid-tree";
 * ```
 */

// ---------------------------------------------------------------------------
// Core primitives
// ---------------------------------------------------------------------------

export { createTreeState } from "./core/createTreeState";
export { createTreeSelection } from "./core/createTreeSelection";
export {
  flattenTree,
  findNodeById,
  collectAllBranchIds,
  findDeepestAncestorNodeById,
} from "./core/flattenTree";

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

export type {
  TreeNode,
  VisibleNode,
  TreeConfig,
  TreeState,
  SelectOptions,
  NodeLoadState,
  DropTarget,
  IconResolver,
  IconDefinition,
} from "./core/types";

// ---------------------------------------------------------------------------
// Path utilities
// ---------------------------------------------------------------------------

export {
  normalizePath,
  getBasename,
  getDirname,
  getExtension,
  joinPaths,
  isHiddenName,
  detectPlatform,
  nativeSort,
  isAncestorPath,
} from "./core/pathUtils";

// ---------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------

export { TreeView } from "./components/TreeView";
export type { TreeViewProps } from "./components/TreeView";

export { VirtualTreeView } from "./components/VirtualTreeView";
export type { VirtualTreeViewProps, VirtualTreeViewRef } from "./components/VirtualTreeView";

// The component is aliased to avoid a name clash with the `TreeNode<T>` type.
// Consumers can also import it directly: `import { TreeNode } from "@tycho/solid-tree/components/TreeNode"`
export { TreeNode as TreeNodeRenderer } from "./components/TreeNode";
export type { TreeNodeProps } from "./components/TreeNode";

// ---------------------------------------------------------------------------
// Addons
// ---------------------------------------------------------------------------

export { createTreeKeyboard } from "./addons/createTreeKeyboard";
export type {
  CreateTreeKeyboardOptions,
  CreateTreeKeyboardReturn,
} from "./addons/createTreeKeyboard";

export {
  createTreeDnd,
  createTreeDndContext,
  computeDropPosition,
} from "./addons/createTreeDnd";
export type {
  CreateTreeDndOptions,
  CreateTreeDndReturn,
  TreeDndContext,
  TreeDndProviderProps,
  DndEvent,
  DropPosition,
} from "./addons/createTreeDnd";

export { createFileIconResolver } from "./addons/createTreeIcons";
export type { CreateFileIconResolverOptions } from "./addons/createTreeIcons";
