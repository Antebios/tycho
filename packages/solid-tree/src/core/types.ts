import type { Component } from "solid-js";

// ---------------------------------------------------------------------------
// Core node shapes
// ---------------------------------------------------------------------------

/**
 * The shape of a single tree node — consumer-defined generic data payload.
 */
export type TreeNode<T = unknown> = {
  id: string;
  /** Arbitrary consumer data attached to this node. */
  data: T;
  children?: TreeNode<T>[];
  /** false = children exist but haven't been loaded yet (async/lazy). */
  childrenLoaded?: boolean;
  /** true = this node can never have children (never show a caret). */
  isLeaf?: boolean;
  /** true = node is grayed out and not interactive. */
  isDisabled?: boolean;
};

// ---------------------------------------------------------------------------
// Flattened visible list
// ---------------------------------------------------------------------------

/**
 * A node as it appears in the flat, ordered visible list produced by
 * `flattenTree`. Every field a node renderer needs — no extra state queries.
 */
export type VisibleNode<T = unknown> = {
  node: TreeNode<T>;
  /** 0 = top-level child of the root. */
  depth: number;
  parentId: string | null;
  /** Position in the flat visible list (0-based). */
  index: number;
  isExpanded: boolean;
  isSelected: boolean;
  isFocused: boolean;
  /** Node has children, or children haven't been loaded yet. */
  hasChildren: boolean;
  /** hasChildren && !isExpanded — a caret should be shown. */
  canExpand: boolean;
};

// ---------------------------------------------------------------------------
// createTreeState config
// ---------------------------------------------------------------------------

/**
 * Configuration passed to `createTreeState`.
 */
export type TreeConfig<T = unknown> = {
  // ---- Data ----------------------------------------------------------------
  /** Reactive signal accessor returning the synthetic root node. */
  rootNode: () => TreeNode<T>;

  // ---- Node shape helpers --------------------------------------------------
  /** Override default child resolution (`node.children`). */
  nodeToChildren?: (node: TreeNode<T>) => TreeNode<T>[] | undefined;
  /** Extra leaf predicate (supplement to `node.isLeaf`). */
  nodeIsLeaf?: (node: TreeNode<T>) => boolean;
  /** Extra disabled predicate (supplement to `node.isDisabled`). */
  nodeIsDisabled?: (node: TreeNode<T>) => boolean;

  // ---- Initial state -------------------------------------------------------
  /** Node ids that start expanded. */
  defaultExpanded?: string[];
  /** Node ids that start selected. */
  defaultSelected?: string[];

  // ---- Selection behavior --------------------------------------------------
  selectionMode?: "none" | "single" | "multi";
  /** Auto-expand the node when its label is clicked. */
  expandOnSelect?: boolean;

  // ---- Async loading -------------------------------------------------------
  /** Called when a node is expanded; use to load remote children. */
  onExpand?: (node: TreeNode<T>) => void | Promise<void>;
  onCollapse?: (node: TreeNode<T>) => void;
  onSelect?: (nodes: TreeNode<T>[]) => void;
  /** Called on Enter key or double-click ("open" action). */
  onActivate?: (node: TreeNode<T>) => void;

  // ---- Sorting -------------------------------------------------------------
  /** Optional comparator applied to children before flattening. */
  sortChildren?: (a: TreeNode<T>, b: TreeNode<T>) => number;
};

// ---------------------------------------------------------------------------
// createTreeState return value
// ---------------------------------------------------------------------------

/**
 * All reactive state and action functions returned by `createTreeState`.
 */
export type TreeState<T = unknown> = {
  // ---- Reactive getters ----------------------------------------------------
  visibleNodes: () => VisibleNode<T>[];
  expandedIds: () => Set<string>;
  selectedIds: () => Set<string>;
  focusedId: () => string | null;

  // ---- Mutation actions ----------------------------------------------------
  expandNode: (id: string) => void;
  collapseNode: (id: string) => void;
  toggleNode: (id: string) => void;
  selectNode: (id: string, options?: SelectOptions) => void;
  /** Select all currently visible nodes (multi-select mode only). */
  selectAll: () => void;
  focusNode: (id: string) => void;
  activateNode: (id: string) => void;
  expandAll: () => void;
  collapseAll: () => void;
  /** Expand the ancestor chain needed to make a node renderable. */
  expandAncestors: (id: string) => void;

  // ---- Queries -------------------------------------------------------------
  getNodeById: (id: string) => TreeNode<T> | undefined;
  getVisibleNodeByIndex: (index: number) => VisibleNode<T> | undefined;
  isExpanded: (id: string) => boolean;
  isSelected: (id: string) => boolean;
  isFocused: (id: string) => boolean;

  // ---- Scroll / focus helpers ----------------------------------------------
  /** Expand ancestors as needed and scroll the node into view. */
  scrollToNode: (id: string) => void;
};

// ---------------------------------------------------------------------------
// Selection helpers
// ---------------------------------------------------------------------------

export type SelectOptions = {
  /** Shift+Click — range select from current anchor to target. */
  extend?: boolean;
  /** Ctrl/⌘+Click — toggle individual node membership. */
  toggle?: boolean;
};

// ---------------------------------------------------------------------------
// Async node loading
// ---------------------------------------------------------------------------

export type NodeLoadState = "idle" | "loading" | "ready" | "error";

// ---------------------------------------------------------------------------
// Drag-and-drop types
// ---------------------------------------------------------------------------

export type DropTarget<T = unknown> = {
  node: TreeNode<T>;
  position: "before" | "into" | "after";
};

// ---------------------------------------------------------------------------
// Icon resolver types
// ---------------------------------------------------------------------------

export type IconResolver<T = unknown> = (
  node: TreeNode<T>,
  state: { expanded: boolean; selected: boolean },
) => IconDefinition;

export type IconDefinition = {
  type: "emoji" | "svg" | "component" | "url";
  value: string | Component;
};
