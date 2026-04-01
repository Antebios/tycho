import { describe, it, expect } from "vitest";
import {
  flattenTree,
  collectAllBranchIds,
  findNodeById,
} from "../src/core/flattenTree";
import type { TreeNode } from "../src/core/types";

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

/**
 * Builds a small, deterministic tree for testing:
 *
 * root
 * ├── a  (branch, 2 children)
 * │   ├── a1  (leaf)
 * │   └── a2  (leaf)
 * ├── b  (branch, 1 child, children NOT yet loaded)
 * │   └── b1  (leaf)
 * └── c  (leaf — isLeaf: true)
 */
function makeTree(): TreeNode<string> {
  return {
    id: "root",
    data: "Root",
    children: [
      {
        id: "a",
        data: "A",
        children: [
          { id: "a1", data: "A1", isLeaf: true },
          { id: "a2", data: "A2", isLeaf: true },
        ],
        childrenLoaded: true,
      },
      {
        id: "b",
        data: "B",
        // childrenLoaded deliberately absent (undefined) → treated as "may have children"
        children: [{ id: "b1", data: "B1", isLeaf: true }],
      },
      {
        id: "c",
        data: "C",
        isLeaf: true,
      },
    ],
    childrenLoaded: true,
  };
}

const EMPTY_SELECTED = new Set<string>();
const NO_FOCUS = null;
const NO_CONFIG = {};

// ---------------------------------------------------------------------------
// flattenTree
// ---------------------------------------------------------------------------

describe("flattenTree", () => {
  it("returns only top-level children when nothing is expanded", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    expect(result).toHaveLength(3);
    expect(result.map((n) => n.node.id)).toEqual(["a", "b", "c"]);
  });

  it("assigns correct depth to top-level nodes", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    for (const vn of result) {
      expect(vn.depth).toBe(0);
    }
  });

  it("expands a branch and inlines its children after the parent", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(["a"]),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    // a, a1, a2, b, c
    expect(result).toHaveLength(5);
    expect(result.map((n) => n.node.id)).toEqual(["a", "a1", "a2", "b", "c"]);
  });

  it("assigns depth 1 to children of an expanded node", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(["a"]),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    const a1 = result.find((n) => n.node.id === "a1")!;
    expect(a1.depth).toBe(1);
    expect(a1.parentId).toBe("a");
  });

  it("assigns sequential index values", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(["a"]),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    for (let i = 0; i < result.length; i++) {
      expect(result[i]!.index).toBe(i);
    }
  });

  it("marks the expanded node with isExpanded=true", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(["a"]),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    const a = result.find((n) => n.node.id === "a")!;
    expect(a.isExpanded).toBe(true);

    const b = result.find((n) => n.node.id === "b")!;
    expect(b.isExpanded).toBe(false);
  });

  it("correctly sets hasChildren and canExpand", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    const a = result.find((n) => n.node.id === "a")!;
    expect(a.hasChildren).toBe(true);
    expect(a.canExpand).toBe(true); // not yet expanded

    const c = result.find((n) => n.node.id === "c")!;
    expect(c.hasChildren).toBe(false);
    expect(c.canExpand).toBe(false);
  });

  it("sets canExpand=false once a branch is expanded", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(["a"]),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    const a = result.find((n) => n.node.id === "a")!;
    expect(a.isExpanded).toBe(true);
    expect(a.canExpand).toBe(false);
  });

  it("treats a node with childrenLoaded=undefined as having children", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    // "b" has childrenLoaded=undefined, so it should show a caret
    const b = result.find((n) => n.node.id === "b")!;
    expect(b.hasChildren).toBe(true);
    expect(b.canExpand).toBe(true);
  });

  it("marks selected ids in the visible list", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(),
      new Set(["a"]),
      NO_FOCUS,
      NO_CONFIG,
    );

    const a = result.find((n) => n.node.id === "a")!;
    expect(a.isSelected).toBe(true);

    const b = result.find((n) => n.node.id === "b")!;
    expect(b.isSelected).toBe(false);
  });

  it("marks the focused id in the visible list", () => {
    const root = makeTree();
    const result = flattenTree(root, new Set(), EMPTY_SELECTED, "b", NO_CONFIG);

    const b = result.find((n) => n.node.id === "b")!;
    expect(b.isFocused).toBe(true);

    const a = result.find((n) => n.node.id === "a")!;
    expect(a.isFocused).toBe(false);
  });

  it("does not include children of a collapsed branch", () => {
    const root = makeTree();
    const result = flattenTree(
      root,
      new Set(), // nothing expanded
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );

    const ids = result.map((n) => n.node.id);
    expect(ids).not.toContain("a1");
    expect(ids).not.toContain("a2");
    expect(ids).not.toContain("b1");
  });

  it("handles an empty root (no children)", () => {
    const root: TreeNode<string> = { id: "root", data: "Root", children: [] };
    const result = flattenTree(
      root,
      new Set(),
      EMPTY_SELECTED,
      NO_FOCUS,
      NO_CONFIG,
    );
    expect(result).toHaveLength(0);
  });

  it("sorts children when sortChildren is provided", () => {
    const root: TreeNode<string> = {
      id: "root",
      data: "Root",
      children: [
        { id: "z", data: "Z", isLeaf: true },
        { id: "a", data: "A", isLeaf: true },
        { id: "m", data: "M", isLeaf: true },
      ],
      childrenLoaded: true,
    };

    const result = flattenTree(root, new Set(), EMPTY_SELECTED, NO_FOCUS, {
      sortChildren: (x, y) => x.data.localeCompare(y.data),
    });

    expect(result.map((n) => n.node.id)).toEqual(["a", "m", "z"]);
  });

  it("uses nodeToChildren override when provided", () => {
    const root: TreeNode<{
      name: string;
      subs?: TreeNode<{ name: string }>[];
    }> = {
      id: "root",
      data: { name: "root" },
      // Deliberately no `children` key
    };

    // Attach children via a side structure
    const fakeChild: TreeNode<{ name: string }> = {
      id: "kid",
      data: { name: "kid" },
      isLeaf: true,
    };

    const result = flattenTree(
      root as TreeNode<unknown>,
      new Set(),
      EMPTY_SELECTED,
      NO_FOCUS,
      {
        nodeToChildren: (n) =>
          (n as typeof root).data.subs ??
          (n.id === "root" ? [fakeChild as TreeNode<unknown>] : []),
      },
    );

    expect(result).toHaveLength(1);
    expect(result[0]!.node.id).toBe("kid");
  });
});

// ---------------------------------------------------------------------------
// collectAllBranchIds
// ---------------------------------------------------------------------------

describe("collectAllBranchIds", () => {
  it("returns all branch node ids except leaves", () => {
    const root = makeTree();
    const ids = collectAllBranchIds(root, {});

    // "a" and "b" are branches; "c", "a1", "a2", "b1" are leaves
    expect(ids.has("a")).toBe(true);
    expect(ids.has("b")).toBe(true);
    expect(ids.has("c")).toBe(false);
    expect(ids.has("a1")).toBe(false);
    expect(ids.has("root")).toBe(false); // root is not included
  });

  it("returns an empty set for a tree with only leaves", () => {
    const root: TreeNode<string> = {
      id: "root",
      data: "Root",
      children: [
        { id: "x", data: "X", isLeaf: true },
        { id: "y", data: "Y", isLeaf: true },
      ],
      childrenLoaded: true,
    };
    expect(collectAllBranchIds(root, {}).size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// findNodeById
// ---------------------------------------------------------------------------

describe("findNodeById", () => {
  it("finds a top-level node", () => {
    const root = makeTree();
    const found = findNodeById(root, "a", {});
    expect(found).toBeDefined();
    expect(found!.node.id).toBe("a");
    expect(found!.ancestorIds).toEqual([]);
  });

  it("finds a nested node and returns its ancestor path", () => {
    const root = makeTree();
    const found = findNodeById(root, "a1", {});
    expect(found).toBeDefined();
    expect(found!.node.id).toBe("a1");
    expect(found!.ancestorIds).toEqual(["a"]);
  });

  it("returns undefined for a non-existent id", () => {
    const root = makeTree();
    expect(findNodeById(root, "does-not-exist", {})).toBeUndefined();
  });
});
