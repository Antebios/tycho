import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot, createSignal } from "solid-js";
import { createTreeState } from "../src/core/createTreeState";
import {
  createTreeDnd,
  createTreeDndContext,
  computeDropPosition,
} from "../src/addons/createTreeDnd";
import type { DndEvent } from "../src/addons/createTreeDnd";
import type { TreeNode } from "../src/core/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type TestData = { name: string; isDir?: boolean };

function makeTree(): TreeNode<TestData> {
  return {
    id: "root",
    data: { name: "root" },
    childrenLoaded: true,
    children: [
      {
        id: "a",
        data: { name: "Alpha", isDir: true },
        childrenLoaded: true,
        children: [
          { id: "a1", data: { name: "Alpha-1" }, isLeaf: true },
          { id: "a2", data: { name: "Alpha-2" }, isLeaf: true },
        ],
      },
      {
        id: "b",
        data: { name: "Beta", isDir: true },
        childrenLoaded: true,
        children: [{ id: "b1", data: { name: "Beta-1" }, isLeaf: true }],
      },
      { id: "c", data: { name: "Charlie" }, isLeaf: true },
    ],
  };
}

/**
 * Build a synthetic DndEvent for use with providerProps handlers.
 *
 * @param draggableId       ID of the node being dragged.
 * @param droppableId       ID of the node under the cursor (omit for null droppable).
 * @param draggableCenterY  Y-center of dragged element (default 14 → middle of 28px row).
 * @param droppableTop      Top of the droppable row (default 0).
 * @param droppableHeight   Height of the droppable row (default 28px).
 */
function makeDndEvent(
  draggableId: string,
  droppableId?: string,
  {
    draggableCenterY = 14,
    droppableTop = 0,
    droppableHeight = 28,
  }: {
    draggableCenterY?: number;
    droppableTop?: number;
    droppableHeight?: number;
  } = {},
): DndEvent {
  return {
    draggable: {
      id: draggableId,
      layout: { center: { y: draggableCenterY } },
    },
    droppable: droppableId
      ? {
          id: droppableId,
          layout: { top: droppableTop, height: droppableHeight },
        }
      : null,
  };
}

// ---------------------------------------------------------------------------
// computeDropPosition — pure unit tests (no reactive scope needed)
// ---------------------------------------------------------------------------

describe("computeDropPosition", () => {
  const H = 28; // row height

  it("returns 'before' when draggable center is in the top 25%", () => {
    // ratio = (6 - 0) / 28 ≈ 0.21 < 0.25
    expect(computeDropPosition(6, 0, H, true)).toBe("before");
    expect(computeDropPosition(6, 0, H, false)).toBe("before");
  });

  it("returns 'after' when draggable center is in the bottom 25%", () => {
    // ratio = (23 - 0) / 28 ≈ 0.82 > 0.75
    expect(computeDropPosition(23, 0, H, true)).toBe("after");
    expect(computeDropPosition(23, 0, H, false)).toBe("after");
  });

  it("returns 'into' for a folder when in the middle 50%", () => {
    // ratio = (14 - 0) / 28 = 0.5 — in the middle zone
    expect(computeDropPosition(14, 0, H, /* isFolder */ true)).toBe("into");
  });

  it("returns 'after' for a leaf even when in the middle 50%", () => {
    expect(computeDropPosition(14, 0, H, /* isFolder */ false)).toBe("after");
  });

  it("respects non-zero droppableTop", () => {
    // row at y=100..128. Center at 114 → ratio = (114-100)/28 = 0.5 → "into" for folder
    expect(computeDropPosition(114, 100, H, true)).toBe("into");
    // Center at 104 → ratio = 4/28 ≈ 0.14 → "before"
    expect(computeDropPosition(104, 100, H, true)).toBe("before");
    // Center at 124 → ratio = 24/28 ≈ 0.86 → "after"
    expect(computeDropPosition(124, 100, H, true)).toBe("after");
  });

  it("falls back to 'into'/'after' when droppableHeight is 0", () => {
    expect(computeDropPosition(14, 0, 0, true)).toBe("into");
    expect(computeDropPosition(14, 0, 0, false)).toBe("after");
  });
});

// ---------------------------------------------------------------------------
// createTreeDndContext
// ---------------------------------------------------------------------------

describe("createTreeDndContext", () => {
  it("creates a context object with a unique _contextId", () => {
    const ctx1 = createTreeDndContext();
    const ctx2 = createTreeDndContext();
    expect(ctx1._contextId).toBeDefined();
    expect(ctx2._contextId).toBeDefined();
    expect(ctx1._contextId).not.toBe(ctx2._contextId);
  });

  it("starts with an empty _instances array", () => {
    const ctx = createTreeDndContext();
    expect(ctx._instances).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// createTreeDnd — initial state
// ---------------------------------------------------------------------------

describe("createTreeDnd — initial state", () => {
  it("starts with no active drag and no drop indicator", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });

      expect(dnd.dropIndicator()).toBeNull();
      expect(dnd.isDragging("a")).toBe(false);
      expect(dnd.activeDragNodes()).toEqual([]);
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// createTreeDnd — drag start
// ---------------------------------------------------------------------------

describe("createTreeDnd — drag start", () => {
  it("sets activeDragIds on onDragStart", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart } = dnd.providerProps();

      onDragStart!(makeDndEvent("a"));

      expect(dnd.isDragging("a")).toBe(true);
      expect(dnd.isDragging("b")).toBe(false);
      expect(dnd.activeDragNodes()).toHaveLength(1);
      expect(dnd.activeDragNodes()[0]?.id).toBe("a");
      dispose();
    });
  });

  it("does NOT start drag when canDrag returns false", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, {
        canDrag: (n) => n.data.isDir === true, // only folders are draggable
        onDrop: vi.fn(),
      });
      const { onDragStart } = dnd.providerProps();

      // "c" is a leaf (no isDir) → blocked
      onDragStart!(makeDndEvent("c"));

      expect(dnd.isDragging("c")).toBe(false);
      expect(dnd.activeDragNodes()).toHaveLength(0);
      dispose();
    });
  });

  it("allows drag when canDrag returns true", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, {
        canDrag: (n) => n.data.isDir === true,
        onDrop: vi.fn(),
      });
      const { onDragStart } = dnd.providerProps();

      onDragStart!(makeDndEvent("a")); // "a" is a folder

      expect(dnd.isDragging("a")).toBe(true);
      dispose();
    });
  });

  it("multi-select drag includes all selected nodes", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({
        rootNode: root,
        selectionMode: "multi",
      });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart } = dnd.providerProps();

      // Select "a" and "b", then drag "a"
      tree.selectNode("a");
      tree.selectNode("b", { toggle: true });
      onDragStart!(makeDndEvent("a"));

      const dragged = dnd
        .activeDragNodes()
        .map((n) => n.id)
        .sort();
      expect(dragged).toEqual(["a", "b"]);
      dispose();
    });
  });

  it("drags only the primary node when it is NOT in the selection", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({
        rootNode: root,
        selectionMode: "multi",
      });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart } = dnd.providerProps();

      // Select "b" only, but drag "a" (a different node)
      tree.selectNode("b");
      onDragStart!(makeDndEvent("a"));

      const dragged = dnd.activeDragNodes().map((n) => n.id);
      expect(dragged).toEqual(["a"]);
      dispose();
    });
  });

  it("canDrag blocks multi-select drag if ANY node fails the check", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({
        rootNode: root,
        selectionMode: "multi",
      });
      const dnd = createTreeDnd(tree, {
        canDrag: (n) => n.data.isDir === true, // leafs blocked
        onDrop: vi.fn(),
      });
      const { onDragStart } = dnd.providerProps();

      // Select folder "a" and leaf "c" — "c" fails canDrag
      tree.selectNode("a");
      tree.selectNode("c", { toggle: true });
      onDragStart!(makeDndEvent("a"));

      expect(dnd.activeDragNodes()).toHaveLength(0);
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// createTreeDnd — drag over / drop indicator
// ---------------------------------------------------------------------------

describe("createTreeDnd — drag over", () => {
  it("sets dropIndicator when dragging over a valid node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // Drag center at y=14, row top=0, height=28 → ratio=0.5 → "into" for folder "b"
      onDragOver!(
        makeDndEvent("c", "b", {
          draggableCenterY: 14,
          droppableTop: 0,
          droppableHeight: 28,
        }),
      );

      const ind = dnd.dropIndicator();
      expect(ind).not.toBeNull();
      expect(ind?.node.id).toBe("b");
      expect(ind?.position).toBe("into");
      dispose();
    });
  });

  it("resolves 'before' position when center is in top 25%", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // ratio = (3 - 0) / 28 ≈ 0.11 → "before"
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 3 }));

      expect(dnd.dropIndicator()?.position).toBe("before");
      dispose();
    });
  });

  it("resolves 'after' position when center is in bottom 25%", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // ratio = (26 - 0) / 28 ≈ 0.93 → "after"
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 26 }));

      expect(dnd.dropIndicator()?.position).toBe("after");
      dispose();
    });
  });

  it("resolves 'after' for a leaf node in the middle zone", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("a"));
      // "c" is a leaf — middle zone → "after" not "into"
      onDragOver!(makeDndEvent("a", "c", { draggableCenterY: 14 }));

      expect(dnd.dropIndicator()?.node.id).toBe("c");
      expect(dnd.dropIndicator()?.position).toBe("after");
      dispose();
    });
  });

  it("clears dropIndicator when dragging over self", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("a"));
      // Drag "a" over "a" itself → should clear indicator
      onDragOver!(makeDndEvent("a", "a", { draggableCenterY: 14 }));

      expect(dnd.dropIndicator()).toBeNull();
      dispose();
    });
  });

  it("clears dropIndicator when canDrop returns false", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, {
        canDrop: (_sources, target) => target.position !== "into",
        onDrop: vi.fn(),
      });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // Middle zone → would be "into" for folder "b" → canDrop blocks it
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 14 }));

      expect(dnd.dropIndicator()).toBeNull();
      dispose();
    });
  });

  it("does not update indicator if no active drag", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragOver } = dnd.providerProps();

      // No drag started
      onDragOver!(makeDndEvent("c", "b"));

      expect(dnd.dropIndicator()).toBeNull();
      dispose();
    });
  });

  it("leaves indicator unchanged when droppable is null", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // First: establish a valid indicator
      onDragOver!(makeDndEvent("c", "b"));
      const before = dnd.dropIndicator();
      expect(before).not.toBeNull();

      // Then: hover over empty space (no droppable)
      onDragOver!(makeDndEvent("c", undefined));

      // Indicator should be preserved
      expect(dnd.dropIndicator()?.node.id).toBe(before?.node.id);
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// createTreeDnd — drag end / onDrop
// ---------------------------------------------------------------------------

describe("createTreeDnd — drag end", () => {
  it("calls onDrop with correct sources and target on dragEnd", () => {
    createRoot((dispose) => {
      const onDrop = vi.fn();
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop });
      const { onDragStart, onDragOver, onDragEnd } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      onDragOver!(makeDndEvent("c", "a", { draggableCenterY: 14 }));
      onDragEnd!(makeDndEvent("c"));

      expect(onDrop).toHaveBeenCalledOnce();
      const [sources, target] = onDrop.mock.calls[0]!;
      expect(sources).toHaveLength(1);
      expect(sources[0].id).toBe("c");
      expect(target.node.id).toBe("a");
      expect(target.position).toBe("into");
      dispose();
    });
  });

  it("does NOT call onDrop when there is no drop indicator", () => {
    createRoot((dispose) => {
      const onDrop = vi.fn();
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop });
      const { onDragStart, onDragEnd } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // No dragOver — no indicator set
      onDragEnd!(makeDndEvent("c"));

      expect(onDrop).not.toHaveBeenCalled();
      dispose();
    });
  });

  it("resets all drag state after dragEnd", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, { onDrop: vi.fn() });
      const { onDragStart, onDragOver, onDragEnd } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      onDragOver!(makeDndEvent("c", "b"));
      onDragEnd!(makeDndEvent("c"));

      expect(dnd.isDragging("c")).toBe(false);
      expect(dnd.dropIndicator()).toBeNull();
      expect(dnd.activeDragNodes()).toHaveLength(0);
      dispose();
    });
  });

  it("calls onDrop for multi-node drag", () => {
    createRoot((dispose) => {
      const onDrop = vi.fn();
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({
        rootNode: root,
        selectionMode: "multi",
      });
      const dnd = createTreeDnd(tree, { onDrop });
      const { onDragStart, onDragOver, onDragEnd } = dnd.providerProps();

      tree.selectNode("a");
      tree.selectNode("b", { toggle: true });
      onDragStart!(makeDndEvent("a"));
      onDragOver!(makeDndEvent("a", "c", { draggableCenterY: 14 })); // "c" = leaf → "after"
      onDragEnd!(makeDndEvent("a"));

      expect(onDrop).toHaveBeenCalledOnce();
      const [sources, target] = onDrop.mock.calls[0]!;
      expect(sources.map((s: TreeNode<TestData>) => s.id).sort()).toEqual([
        "a",
        "b",
      ]);
      expect(target.node.id).toBe("c");
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// createTreeDnd — hover-expand
// ---------------------------------------------------------------------------

describe("createTreeDnd — hover-expand", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("expands a collapsed folder after the delay", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, {
        onDrop: vi.fn(),
        openFolderDelay: 600,
      });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // Hover "into" folder "b" (collapsed)
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 14 }));

      expect(tree.isExpanded("b")).toBe(false); // not yet

      vi.advanceTimersByTime(600);

      expect(tree.isExpanded("b")).toBe(true); // expanded after delay
      dispose();
    });
  });

  it("uses custom openFolderDelay", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, {
        onDrop: vi.fn(),
        openFolderDelay: 200,
      });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 14 }));

      vi.advanceTimersByTime(199);
      expect(tree.isExpanded("b")).toBe(false);

      vi.advanceTimersByTime(1);
      expect(tree.isExpanded("b")).toBe(true);
      dispose();
    });
  });

  it("does NOT re-start timer if still hovering the same folder", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, {
        onDrop: vi.fn(),
        openFolderDelay: 600,
      });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 14 }));
      vi.advanceTimersByTime(400);

      // Same node again — timer should NOT reset
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 15 }));
      vi.advanceTimersByTime(200); // total 600ms from first hover

      expect(tree.isExpanded("b")).toBe(true);
      dispose();
    });
  });

  it("resets timer when moving to a different node", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, {
        onDrop: vi.fn(),
        openFolderDelay: 600,
      });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // Start hovering "b"
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 14 }));
      vi.advanceTimersByTime(400);

      // Move to "a" — should reset the timer
      onDragOver!(makeDndEvent("c", "a", { draggableCenterY: 14 }));
      vi.advanceTimersByTime(400);

      // Neither should be expanded yet (a's timer only at 400ms)
      expect(tree.isExpanded("b")).toBe(false);
      expect(tree.isExpanded("a")).toBe(false);

      vi.advanceTimersByTime(200); // "a" timer completes at 600ms
      expect(tree.isExpanded("a")).toBe(true);
      dispose();
    });
  });

  it("does NOT start timer for an already-expanded folder", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      tree.expandNode("b"); // pre-expand "b"
      const dnd = createTreeDnd(tree, {
        onDrop: vi.fn(),
        openFolderDelay: 600,
      });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 14 }));
      vi.advanceTimersByTime(700);

      // "b" is already expanded — no timer effect, stays expanded (correct)
      expect(tree.isExpanded("b")).toBe(true);
      dispose();
    });
  });

  it("cancels hover-expand timer when position changes to 'before'", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const dnd = createTreeDnd(tree, {
        onDrop: vi.fn(),
        openFolderDelay: 600,
      });
      const { onDragStart, onDragOver } = dnd.providerProps();

      onDragStart!(makeDndEvent("c"));
      // Hover "into" b
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 14 }));
      vi.advanceTimersByTime(400);

      // Move to "before" zone on the same node
      onDragOver!(makeDndEvent("c", "b", { draggableCenterY: 3 }));
      vi.advanceTimersByTime(300);

      // Timer was cancelled — b should NOT be expanded
      expect(tree.isExpanded("b")).toBe(false);
      dispose();
    });
  });
});

// ---------------------------------------------------------------------------
// createTreeDnd — cross-tree context
// ---------------------------------------------------------------------------

describe("createTreeDnd — createTreeDndContext", () => {
  it("registers the instance in the context on creation", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const ctx = createTreeDndContext();

      createTreeDnd(tree, { context: ctx, onDrop: vi.fn() });

      expect(ctx._instances).toHaveLength(1);
      expect(ctx._instances[0]?.ownerContextId).toBe(ctx._contextId);
      dispose();
    });
  });

  it("registers both instances when two trees share a context", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const treeA = createTreeState<TestData>({ rootNode: root });
      const treeB = createTreeState<TestData>({ rootNode: root });
      const ctx = createTreeDndContext();

      createTreeDnd(treeA, { context: ctx, onDrop: vi.fn() });
      createTreeDnd(treeB, { context: ctx, onDrop: vi.fn() });

      expect(ctx._instances).toHaveLength(2);
      dispose();
    });
  });

  it("removes the instance from context on dispose", () => {
    const ctx = createTreeDndContext();
    let disposeInner!: () => void;

    createRoot((disposeOuter) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });

      // Create a nested reactive root so we can dispose just the dnd instance
      createRoot((d) => {
        disposeInner = d;
        createTreeDnd(tree, { context: ctx, onDrop: vi.fn() });
      });

      expect(ctx._instances).toHaveLength(1);
      disposeOuter();
    });

    disposeInner();
    expect(ctx._instances).toHaveLength(0);
  });

  it("exposes handleDragOver on the registered instance", () => {
    createRoot((dispose) => {
      const [root] = createSignal(makeTree());
      const tree = createTreeState<TestData>({ rootNode: root });
      const ctx = createTreeDndContext();
      const dnd = createTreeDnd(tree, { context: ctx, onDrop: vi.fn() });
      const { onDragStart } = dnd.providerProps();

      // Simulate a drag start so activeDragIds is populated
      onDragStart!(makeDndEvent("c"));

      const inst = ctx._instances[0]!;
      // Call handleDragOver from the context instance — should update dropIndicator
      inst.handleDragOver("b", 14, 0, 28);

      expect(dnd.dropIndicator()?.node.id).toBe("b");
      expect(dnd.dropIndicator()?.position).toBe("into");
      dispose();
    });
  });
});
