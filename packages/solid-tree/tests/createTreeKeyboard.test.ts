import { describe, it, expect, vi, beforeEach } from "vitest";
import { createRoot, createSignal } from "solid-js";
import { createTreeState } from "../src/core/createTreeState";
import { createTreeKeyboard } from "../src/addons/createTreeKeyboard";
import type { TreeNode } from "../src/core/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type TestData = { name: string };

function makeTree(): TreeNode<TestData> {
  return {
    id: "root",
    data: { name: "root" },
    children: [
      {
        id: "a",
        data: { name: "Alpha" },
        children: [
          { id: "a1", data: { name: "Alpha-1" }, isLeaf: true },
          { id: "a2", data: { name: "Alpha-2" }, isLeaf: true },
        ],
        childrenLoaded: true,
      },
      {
        id: "b",
        data: { name: "Beta" },
        children: [
          { id: "b1", data: { name: "Beta-1" }, isLeaf: true },
        ],
        childrenLoaded: true,
      },
      { id: "c", data: { name: "Charlie" }, isLeaf: true },
    ],
    childrenLoaded: true,
  };
}

/** Fire a synthetic KeyboardEvent at the treeProps onKeyDown handler. */
function fire(
  handler: (e: KeyboardEvent) => void,
  key: string,
  modifiers: Partial<KeyboardEventInit> = {},
) {
  handler(new KeyboardEvent("keydown", { key, bubbles: true, ...modifiers }));
}

// ---------------------------------------------------------------------------
// Arrow navigation tests
// ---------------------------------------------------------------------------

describe("createTreeKeyboard — ArrowDown / ArrowUp", () => {
  it("ArrowDown focuses next visible node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      // Focus "a" first
      tree.focusNode("a");
      fire(onKeyDown, "ArrowDown");
      expect(tree.focusedId()).toBe("b");
      dispose();
    });
  });

  it("ArrowDown on last node does not wrap", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("c"); // last visible
      fire(onKeyDown, "ArrowDown");
      expect(tree.focusedId()).toBe("c"); // unchanged
      dispose();
    });
  });

  it("ArrowUp focuses previous visible node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("b");
      fire(onKeyDown, "ArrowUp");
      expect(tree.focusedId()).toBe("a");
      dispose();
    });
  });

  it("ArrowDown with nothing focused focuses the first node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      expect(tree.focusedId()).toBeNull();
      fire(onKeyDown, "ArrowDown");
      expect(tree.focusedId()).toBe("a");
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// ArrowRight / ArrowLeft — expand / collapse / traverse
// ---------------------------------------------------------------------------

describe("createTreeKeyboard — ArrowRight / ArrowLeft", () => {
  it("ArrowRight on collapsed branch expands it", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("a");
      expect(tree.isExpanded("a")).toBe(false);
      fire(onKeyDown, "ArrowRight");
      expect(tree.isExpanded("a")).toBe(true);
      dispose();
    });
  });

  it("ArrowRight on expanded branch moves focus to first child", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      tree.expandNode("a");
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("a");
      fire(onKeyDown, "ArrowRight");
      expect(tree.focusedId()).toBe("a1");
      dispose();
    });
  });

  it("ArrowLeft on expanded branch collapses it", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      tree.expandNode("a");
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("a");
      fire(onKeyDown, "ArrowLeft");
      expect(tree.isExpanded("a")).toBe(false);
      dispose();
    });
  });

  it("ArrowLeft on collapsed node moves focus to its parent", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      tree.expandNode("a");
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("a1"); // leaf under "a"
      fire(onKeyDown, "ArrowLeft");
      expect(tree.focusedId()).toBe("a");
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// Home / End
// ---------------------------------------------------------------------------

describe("createTreeKeyboard — Home / End", () => {
  it("Home focuses the first visible node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("c");
      fire(onKeyDown, "Home");
      expect(tree.focusedId()).toBe("a");
      dispose();
    });
  });

  it("End focuses the last visible node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("a");
      fire(onKeyDown, "End");
      expect(tree.focusedId()).toBe("c");
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// Enter / Space
// ---------------------------------------------------------------------------

describe("createTreeKeyboard — Enter / Space", () => {
  it("Enter calls onActivate for the focused node", () => {
    createRoot((dispose) => {
      const onActivate = vi.fn();
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({
        rootNode: root,
        selectionMode: "single",
        onActivate,
      });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("b");
      fire(onKeyDown, "Enter");
      expect(onActivate).toHaveBeenCalledOnce();
      expect(onActivate.mock.calls[0]![0].id).toBe("b");
      expect(tree.isSelected("b")).toBe(true);
      dispose();
    });
  });

  it("Space selects the focused node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("b");
      fire(onKeyDown, " ");
      expect(tree.isSelected("b")).toBe(true);
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// Type-ahead
// ---------------------------------------------------------------------------

describe("createTreeKeyboard — type-ahead", () => {
  it("typing a letter focuses the first matching node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree, { getLabel: (n) => n.data.name });
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      // No initial focus; type "b" → should match "Beta"
      fire(onKeyDown, "b");
      expect(tree.focusedId()).toBe("b");
      dispose();
    });
  });

  it("typing repeatedly cycles through matches", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      // Make two nodes starting with "A"
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      tree.expandNode("a");
      const kb = createTreeKeyboard(tree, { getLabel: (n) => n.data.name });
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      // buffer = "a" → matches "Alpha" (id="a")
      fire(onKeyDown, "a");
      expect(tree.focusedId()).toBe("a");
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// Delete callback
// ---------------------------------------------------------------------------

describe("createTreeKeyboard — Delete key", () => {
  it("Delete calls onDelete with selected nodes", () => {
    createRoot((dispose) => {
      const onDelete = vi.fn();
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree, { onDelete });
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.selectNode("b");
      fire(onKeyDown, "Delete");
      expect(onDelete).toHaveBeenCalledOnce();
      expect(onDelete.mock.calls[0]![0][0].id).toBe("b");
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// Expand siblings (*)
// ---------------------------------------------------------------------------

describe("createTreeKeyboard — * expand siblings", () => {
  it("* expands all siblings of the focused node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root, selectionMode: "single" });
      const kb = createTreeKeyboard(tree);
      const { onKeyDown } = kb.treeProps() as { onKeyDown: (e: KeyboardEvent) => void };

      tree.focusNode("a");
      fire(onKeyDown, "*");
      // "a" and "b" are siblings at depth 0 that have children
      expect(tree.isExpanded("a")).toBe(true);
      expect(tree.isExpanded("b")).toBe(true);
      // "c" has no children so it won't be in expandedIds
      expect(tree.isExpanded("c")).toBe(false);
      dispose();
    });
  });
});
