/**
 * createTreeState tests
 *
 * These tests run in a "browser-like" environment provided by vitest's
 * happy-dom/jsdom global, which lets the SolidJS reactive primitives
 * (`createSignal`, `createMemo`) work correctly.
 *
 * Key invariant under test: **single-click immediately fires `onSelect`
 * and updates reactive state** — no "focus first" intermediary step.
 */
import { describe, it, expect, vi } from "vitest";
import { createRoot } from "solid-js";
import { createTreeState } from "../src/core/createTreeState";
import type { TreeNode } from "../src/core/types";

// ---------------------------------------------------------------------------
// Shared fixture
// ---------------------------------------------------------------------------

/**
 * root
 * ├── a  (branch)
 * │   ├── a1  (leaf)
 * │   └── a2  (leaf)
 * └── b  (leaf)
 */
function makeRoot(): TreeNode<string> {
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
        isLeaf: true,
      },
    ],
    childrenLoaded: true,
  };
}

// ---------------------------------------------------------------------------
// visibleNodes reactive derivation
// ---------------------------------------------------------------------------

describe("createTreeState — visibleNodes", () => {
  it("returns top-level nodes when nothing is expanded", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
      });

      expect(tree.visibleNodes()).toHaveLength(2);
      expect(tree.visibleNodes().map((n) => n.node.id)).toEqual(["a", "b"]);
      dispose();
    });
  });

  it("includes children when a node is expanded", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        defaultExpanded: ["a"],
      });

      expect(tree.visibleNodes()).toHaveLength(4); // a, a1, a2, b
      expect(tree.visibleNodes().map((n) => n.node.id)).toEqual([
        "a",
        "a1",
        "a2",
        "b",
      ]);
      dispose();
    });
  });

  it("updates visibleNodes reactively after expandNode", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });

      expect(tree.visibleNodes()).toHaveLength(2);
      tree.expandNode("a");
      expect(tree.visibleNodes()).toHaveLength(4);
      dispose();
    });
  });

  it("updates visibleNodes reactively after collapseNode", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        defaultExpanded: ["a"],
      });

      expect(tree.visibleNodes()).toHaveLength(4);
      tree.collapseNode("a");
      expect(tree.visibleNodes()).toHaveLength(2);
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// expand / collapse / toggle
// ---------------------------------------------------------------------------

describe("createTreeState — expand/collapse/toggle", () => {
  it("expandNode adds id to expandedIds", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      expect(tree.isExpanded("a")).toBe(false);
      tree.expandNode("a");
      expect(tree.isExpanded("a")).toBe(true);
      dispose();
    });
  });

  it("collapseNode removes id from expandedIds", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        defaultExpanded: ["a"],
      });
      expect(tree.isExpanded("a")).toBe(true);
      tree.collapseNode("a");
      expect(tree.isExpanded("a")).toBe(false);
      dispose();
    });
  });

  it("toggleNode switches expansion state", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      tree.toggleNode("a");
      expect(tree.isExpanded("a")).toBe(true);
      tree.toggleNode("a");
      expect(tree.isExpanded("a")).toBe(false);
      dispose();
    });
  });

  it("expandNode is idempotent (calling twice is safe)", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      tree.expandNode("a");
      tree.expandNode("a");
      expect(tree.isExpanded("a")).toBe(true);
      dispose();
    });
  });

  it("collapseNode is idempotent (calling on already-collapsed is safe)", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      tree.collapseNode("a"); // already collapsed
      expect(tree.isExpanded("a")).toBe(false);
      dispose();
    });
  });

  it("expandAll expands all branch nodes", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      tree.expandAll();
      expect(tree.isExpanded("a")).toBe(true);
      // "b" and leaves have no children so they won't be in expandedIds
      expect(tree.isExpanded("b")).toBe(false);
      dispose();
    });
  });

  it("collapseAll collapses all nodes", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        defaultExpanded: ["a"],
      });
      expect(tree.isExpanded("a")).toBe(true);
      tree.collapseAll();
      expect(tree.isExpanded("a")).toBe(false);
      dispose();
    });
  });

  it("calls onExpand callback when a node is expanded", () => {
    createRoot((dispose) => {
      const onExpand = vi.fn();
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        onExpand,
      });
      tree.expandNode("a");
      expect(onExpand).toHaveBeenCalledOnce();
      expect(onExpand.mock.calls[0]![0].id).toBe("a");
      dispose();
    });
  });

  it("calls onCollapse callback when a node is collapsed", () => {
    createRoot((dispose) => {
      const onCollapse = vi.fn();
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        defaultExpanded: ["a"],
        onCollapse,
      });
      tree.collapseNode("a");
      expect(onCollapse).toHaveBeenCalledOnce();
      expect(onCollapse.mock.calls[0]![0].id).toBe("a");
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// Selection — immediate, first-click behaviour (the key zag-js fix)
// ---------------------------------------------------------------------------

describe("createTreeState — selectNode (immediate selection contract)", () => {
  it("selecting a node fires onSelect immediately on the first call", () => {
    createRoot((dispose) => {
      const onSelect = vi.fn();
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        onSelect,
      });

      // FIRST click — must immediately fire without any prior focus step
      tree.selectNode("b");
      expect(onSelect).toHaveBeenCalledOnce();
      dispose();
    });
  });

  it("selectNode updates selectedIds", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      tree.selectNode("b");
      expect(tree.isSelected("b")).toBe(true);
      expect(tree.isSelected("a")).toBe(false);
      dispose();
    });
  });

  it("selecting a different node replaces selection in single mode", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        selectionMode: "single",
      });
      tree.selectNode("a");
      tree.selectNode("b");
      expect(tree.isSelected("b")).toBe(true);
      expect(tree.isSelected("a")).toBe(false);
      dispose();
    });
  });

  it("selectNode does nothing when selectionMode=none", () => {
    createRoot((dispose) => {
      const onSelect = vi.fn();
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        selectionMode: "none",
        onSelect,
      });
      tree.selectNode("a");
      expect(onSelect).not.toHaveBeenCalled();
      expect(tree.isSelected("a")).toBe(false);
      dispose();
    });
  });

  it("toggle option adds/removes node in multi mode", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        selectionMode: "multi",
      });

      tree.selectNode("a");
      tree.selectNode("b", { toggle: true });
      expect(tree.isSelected("a")).toBe(true);
      expect(tree.isSelected("b")).toBe(true);

      // Toggle b again → deselects
      tree.selectNode("b", { toggle: true });
      expect(tree.isSelected("b")).toBe(false);
      dispose();
    });
  });

  it("re-selecting an already-selected node fires onSelect again", () => {
    createRoot((dispose) => {
      const onSelect = vi.fn();
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        onSelect,
      });
      tree.selectNode("a");
      tree.selectNode("a"); // second click
      expect(onSelect).toHaveBeenCalledTimes(2);
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// expandOnSelect
// ---------------------------------------------------------------------------

describe("createTreeState — expandOnSelect", () => {
  it("auto-expands a branch node when selected if expandOnSelect=true", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        expandOnSelect: true,
      });

      expect(tree.isExpanded("a")).toBe(false);
      tree.selectNode("a");
      expect(tree.isExpanded("a")).toBe(true);
      dispose();
    });
  });

  it("does not expand a leaf node even when expandOnSelect=true", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        expandOnSelect: true,
      });

      tree.selectNode("b"); // b is a leaf
      expect(tree.isExpanded("b")).toBe(false);
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// focusNode / activateNode
// ---------------------------------------------------------------------------

describe("createTreeState — focus and activate", () => {
  it("focusNode updates focusedId", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      tree.focusNode("a");
      expect(tree.isFocused("a")).toBe(true);
      expect(tree.isFocused("b")).toBe(false);
      dispose();
    });
  });

  it("focusedId is reflected in visibleNodes[].isFocused", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      tree.focusNode("b");
      const bNode = tree.visibleNodes().find((n) => n.node.id === "b")!;
      expect(bNode.isFocused).toBe(true);
      dispose();
    });
  });

  it("activateNode fires onActivate", () => {
    createRoot((dispose) => {
      const onActivate = vi.fn();
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        onActivate,
      });
      tree.activateNode("b");
      expect(onActivate).toHaveBeenCalledOnce();
      expect(onActivate.mock.calls[0]![0].id).toBe("b");
      dispose();
    });
  });

  it("activateNode does nothing if onActivate is not provided", () => {
    createRoot((dispose) => {
      // Should not throw
      const tree = createTreeState<string>({ rootNode: makeRoot });
      expect(() => tree.activateNode("b")).not.toThrow();
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

describe("createTreeState — queries", () => {
  it("getNodeById returns the node with matching id", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      const node = tree.getNodeById("a");
      expect(node).toBeDefined();
      expect(node!.id).toBe("a");
      dispose();
    });
  });

  it("getNodeById returns undefined for unknown id", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      expect(tree.getNodeById("does-not-exist")).toBeUndefined();
      dispose();
    });
  });

  it("getVisibleNodeByIndex returns the node at that index", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({
        rootNode: makeRoot,
        defaultExpanded: ["a"],
      });
      // Index 0 = "a", 1 = "a1", 2 = "a2", 3 = "b"
      expect(tree.getVisibleNodeByIndex(0)!.node.id).toBe("a");
      expect(tree.getVisibleNodeByIndex(3)!.node.id).toBe("b");
      dispose();
    });
  });

  it("getVisibleNodeByIndex returns undefined for out-of-range index", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      expect(tree.getVisibleNodeByIndex(99)).toBeUndefined();
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// Ancestor expansion and scroll helpers
// ---------------------------------------------------------------------------

describe("createTreeState — expandAncestors", () => {
  it("makes the target visible without requesting DOM scroll", () => {
    createRoot((dispose) => {
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      const tree = createTreeState<string>({ rootNode: makeRoot });

      tree.expandAncestors("a1");

      expect(tree.isExpanded("a")).toBe(true);
      expect(scrollIntoView).not.toHaveBeenCalled();
      scrollIntoView.mockRestore();
      dispose();
    });
  });
});

describe("createTreeState — scrollToNode", () => {
  it("expands ancestors needed to make the target visible", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });

      // "a1" is inside "a" which is collapsed
      expect(tree.isExpanded("a")).toBe(false);
      tree.scrollToNode("a1");
      expect(tree.isExpanded("a")).toBe(true);
      dispose();
    });
  });

  it("does nothing for an unknown node id", () => {
    createRoot((dispose) => {
      const tree = createTreeState<string>({ rootNode: makeRoot });
      // Should not throw
      expect(() => tree.scrollToNode("ghost")).not.toThrow();
      dispose();
    });
  });
});
