import { createRoot, createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import {
  createPaneKeyHandler,
  type PaneKeyHandlerOptions,
  type PaneTreeKeys,
} from "../../src/mainview/components/views/pane/paneKeyHandler";
import {
  createPaneNavigation,
  findEntryIndex,
} from "../../src/mainview/components/views/pane/paneNavigation";
import {
  createPathEditor,
  isPathEditClickTarget,
} from "../../src/mainview/components/views/pane/pathEditor";
import {
  createPaneTreeKeyboard,
  findTreeEntryRowIndex,
  type PaneTreeRow,
} from "../../src/mainview/components/views/pane/paneTreeKeyboard";
import type { FileEntry } from "../../src/types/tauri.types";
import { createPaneTreeRows } from "../../src/mainview/components/views/pane/paneTreeRows";
import { createDefaultListerPresentationState } from "../../src/mainview/utils/listerPresentationHelpers";

const entry = (name: string, isDirectory = false): FileEntry =>
  ({ name, path: `/work/${name}`, isDirectory }) as FileEntry;

function harness(overrides: Partial<PaneKeyHandlerOptions> = {}) {
  const entries = [entry("a.txt"), entry("b.txt"), entry("c.txt"), entry("docs", true)];
  const options: PaneKeyHandlerOptions = {
    isolateEvents: false,
    openCurrentFolderList: vi.fn(),
    entries: () => entries,
    selectedIndex: () => 0,
    selection: {
      selectEntry: vi.fn(),
      selectRange: vi.fn(),
      moveCursor: vi.fn(),
      toggleCursorSelection: vi.fn(),
      selectAll: vi.fn(),
      clearSelection: vi.fn(),
    },
    getSelectedEntries: () => [],
    openEntry: vi.fn(),
    pageStep: () => 10,
    scrollRowIntoView: vi.fn(),
    ...overrides,
  };
  const { onKeyDown, actions } = createPaneKeyHandler(options);
  return { options, handle: onKeyDown, actions, entries };
}

function press(key: string, init: KeyboardEventInit = {}, target?: HTMLElement) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  if (target) Object.defineProperty(event, "target", { value: target });
  vi.spyOn(event, "stopPropagation");
  return event;
}

function treeKeys(overrides: Partial<PaneTreeKeys> = {}): PaneTreeKeys {
  return {
    handleArrowKey: () => false,
    openActive: () => false,
    toggleActive: () => false,
    moveCursorBy: () => false,
    activeEntry: () => null,
    ...overrides,
  };
}

describe("createPaneKeyHandler", () => {
  it("moves the selection, extends with Shift, and moves only the cursor with Ctrl", () => {
    const { options, handle } = harness();
    handle(press("ArrowDown"));
    handle(press("ArrowDown", { shiftKey: true }));
    handle(press("End", { ctrlKey: true }));
    expect(options.selection.selectEntry).toHaveBeenCalledWith(1);
    expect(options.selection.selectRange).toHaveBeenCalledWith(1);
    expect(options.selection.moveCursor).toHaveBeenCalledWith(3);
  });

  it("moves only the cursor with plain arrows in the Commander keymap", () => {
    const { options, handle } = harness({ cursorModel: () => "mark" });
    handle(press("ArrowDown"));
    expect(options.selection.moveCursor).toHaveBeenCalledWith(1);
    expect(options.selection.selectEntry).not.toHaveBeenCalled();
  });

  it("leaves shortcuts to the keybinding service", () => {
    const { options, handle } = harness();
    for (const [key, init] of [
      ["Enter", {}],
      ["Delete", {}],
      ["c", { ctrlKey: true }],
      ["ArrowLeft", { altKey: true }],
      ["Escape", {}],
    ] as const) {
      const event = press(key, init);
      handle(event);
      expect(event.defaultPrevented).toBe(false);
    }
    expect(options.openEntry).not.toHaveBeenCalled();
  });

  it("stops propagation only when isolating events", () => {
    const isolated = harness({ isolateEvents: true });
    const shared = harness();
    const first = press("ArrowDown");
    const second = press("ArrowDown");
    isolated.handle(first);
    shared.handle(second);
    expect(first.stopPropagation).toHaveBeenCalled();
    expect(second.stopPropagation).not.toHaveBeenCalled();
  });

  it("ignores keys typed into inputs and while a modal is open", () => {
    const { options, handle } = harness();
    handle(press("ArrowDown", {}, document.createElement("input")));
    const modal = harness({ isModalOpen: () => true });
    modal.handle(press("ArrowDown"));
    expect(options.selection.selectEntry).not.toHaveBeenCalled();
    expect(modal.options.selection.selectEntry).not.toHaveBeenCalled();
  });

  it("lets a consuming Tree view handler win before the cursor model", () => {
    const handleArrowKey = vi.fn(() => true);
    const { options, handle } = harness({ tree: treeKeys({ handleArrowKey }) });
    handle(press("ArrowDown"));
    expect(handleArrowKey).toHaveBeenCalled();
    expect(options.selection.selectEntry).not.toHaveBeenCalled();
  });
});

describe("pane key actions", () => {
  it("opens the cursor item, or the active Tree view row", () => {
    const { options, actions } = harness();
    actions.openCursor();
    expect(options.openEntry).toHaveBeenCalledWith(expect.objectContaining({ name: "a.txt" }));

    const openActive = vi.fn(() => true);
    const tree = harness({ tree: treeKeys({ openActive }) });
    tree.actions.openCursor();
    expect(openActive).toHaveBeenCalled();
    expect(tree.options.openEntry).not.toHaveBeenCalled();
  });

  it("marks the cursor item and moves down", () => {
    const { options, actions } = harness();
    actions.markAndMoveDown();
    expect(options.selection.toggleCursorSelection).toHaveBeenCalled();
    expect(options.selection.moveCursor).toHaveBeenCalledWith(1);
    expect(options.scrollRowIntoView).toHaveBeenCalledWith(1);
  });

  it("clears the selection but keeps the cursor", () => {
    const { options, actions } = harness({ selectedIndex: () => 2 });
    actions.clearSelection();
    expect(options.selection.clearSelection).toHaveBeenCalled();
    expect(options.selection.moveCursor).toHaveBeenCalledWith(2);
  });

  it("falls back to the cursor item only in the Commander keymap", () => {
    expect(harness().actions.selectedEntries()).toEqual([]);
    const commander = harness({ cursorModel: () => "mark" });
    expect(commander.actions.selectedEntries()).toEqual([commander.entries[0]]);
    const marked = harness({
      cursorModel: () => "mark",
      getSelectedEntries: () => [entry("b.txt")],
    });
    expect(marked.actions.selectedEntries().map((item) => item.name)).toEqual(["b.txt"]);
  });

  it("edits files but not folders, and focuses the pane before the folder list", () => {
    const folder = harness({ selectedIndex: () => 3 });
    folder.actions.editCursor();
    expect(folder.options.openEntry).not.toHaveBeenCalled();

    const focusPane = vi.fn();
    const { options, actions } = harness({ focusPane });
    actions.editCursor();
    actions.openFolderList();
    expect(options.openEntry).toHaveBeenCalledWith(expect.objectContaining({ name: "a.txt" }));
    expect(focusPane).toHaveBeenCalled();
    expect(options.openCurrentFolderList).toHaveBeenCalled();
  });
});

describe("createPaneNavigation", () => {
  it("matches entries ignoring trailing separators", () => {
    expect(findEntryIndex([{ path: "/a/x" }, { path: "/a/y/" }], "/a/y")).toBe(1);
  });

  it("restores the folder just left as the selection after Up", async () => {
    await new Promise<void>((resolve) =>
      createRoot(async (dispose) => {
        const [path, setPath] = createSignal("/work/project");
        const [entries, setEntries] = createSignal<{ path: string }[]>([]);
        const selectEntry = vi.fn();
        const navigation = createPaneNavigation({
          history: { canGoBack: () => false, canGoForward: () => false, goBack: () => null, goForward: () => null },
          currentPath: path,
          navigate: (next) => setPath(next),
          setFilterText: vi.fn(),
          entries,
          selectEntry,
          scrollRowIntoView: vi.fn(),
        });
        expect(navigation.canGoUp()).toBe(true);
        navigation.goUp();
        expect(path()).toBe("/work");
        setEntries([{ path: "/work/other" }, { path: "/work/project" }]);
        await Promise.resolve();
        expect(selectEntry).toHaveBeenCalledWith(1);
        dispose();
        resolve();
      }),
    );
  });
});

describe("createPathEditor", () => {
  it("ignores clicks on interactive path-row regions", () => {
    const nav = document.createElement("nav");
    nav.innerHTML = '<div class="pane-nav-buttons"><button></button></div><span class="empty"></span>';
    expect(isPathEditClickTarget(nav.querySelector("button"))).toBe(false);
    expect(isPathEditClickTarget(nav.querySelector(".empty"))).toBe(true);
  });

  it("navigates only to a trimmed, different path", () => {
    createRoot((dispose) => {
      const navigateTo = vi.fn();
      const editor = createPathEditor({ currentPath: () => "/work", navigateTo });
      editor.enter();
      expect(editor.isEditing()).toBe(true);
      editor.setDraft("  /work  ");
      editor.apply();
      expect(navigateTo).not.toHaveBeenCalled();
      editor.enter();
      editor.setDraft(" /other ");
      editor.apply();
      expect(navigateTo).toHaveBeenCalledWith("/other");
      expect(editor.isEditing()).toBe(false);
      dispose();
    });
  });
});

describe("createPaneTreeKeyboard", () => {
  const expandedTree = () => createPaneTreeRows(
    () => "/work",
    () => [entry("dir", true)],
    () => createDefaultListerPresentationState({ viewMode: "tree" }),
    () => new Set(["/work/dir"]),
    () => ({ "/work/dir": [entry("dir/nested.txt")] }),
  );

  const rows: PaneTreeRow[] = [
    { type: "group", depth: 0 } as PaneTreeRow,
    { type: "entry", depth: 0, topLevelIndex: 0, entry: entry("dir", true) } as PaneTreeRow,
    { type: "entry", depth: 1, topLevelIndex: -1, entry: entry("dir/nested.txt") } as PaneTreeRow,
  ];

  it("skips group headers when searching for entry rows", () => {
    expect(findTreeEntryRowIndex(rows, 0, 1)).toBe(1);
    expect(findTreeEntryRowIndex(rows, 0, -1)).toBeNull();
  });

  it("selects top-level rows by index and nested rows by highlight", () => {
    createRoot((dispose) => {
      const [highlighted, setHighlighted] = createSignal<string | null>(null);
      const [cursor, setCursor] = createSignal<string | null>(null);
      const selection = {
        selectEntry: vi.fn(),
        clearSelection: vi.fn(),
        moveCursor: vi.fn(),
        toggleCursorSelection: vi.fn(),
      };
      const tree = createPaneTreeKeyboard({
        viewMode: () => "tree",
        ...expandedTree(),
        selectedIndex: () => 0,
        selection,
        cursorPath: cursor,
        setCursorPath: setCursor,
        highlightedPath: highlighted,
        setHighlightedPath: setHighlighted,
        isExpanded: () => true,
        toggleExpand: vi.fn(),
        openEntry: vi.fn(),
        scrollRowIntoView: vi.fn(),
        announce: vi.fn(),
        isolateEvents: true,
      });
      const down = press("ArrowDown");
      expect(tree.handleArrowKey(down)).toBe(true);
      expect(down.stopPropagation).toHaveBeenCalled();
      expect(highlighted()).toBe("/work/dir/nested.txt");
      expect(selection.clearSelection).toHaveBeenCalled();
      expect(tree.handleArrowKey(press("a"))).toBe(false);
      dispose();
    });
  });

  it("opens and toggles the active row and moves only the cursor when asked", () => {
    createRoot((dispose) => {
      const [highlighted, setHighlighted] = createSignal<string | null>("/work/dir/nested.txt");
      const [cursor, setCursor] = createSignal<string | null>(null);
      const openEntry = vi.fn();
      const selection = {
        selectEntry: vi.fn(),
        clearSelection: vi.fn(),
        moveCursor: vi.fn(),
        toggleCursorSelection: vi.fn(),
      };
      const tree = createPaneTreeKeyboard({
        viewMode: () => "tree",
        ...expandedTree(),
        selectedIndex: () => null,
        selection,
        cursorPath: cursor,
        setCursorPath: setCursor,
        highlightedPath: highlighted,
        setHighlightedPath: setHighlighted,
        isExpanded: () => true,
        toggleExpand: vi.fn(),
        openEntry,
        scrollRowIntoView: vi.fn(),
        announce: vi.fn(),
        isolateEvents: false,
        cursorOnly: () => true,
      });
      expect(tree.activeEntry()?.name).toBe("dir/nested.txt");
      expect(tree.openActive()).toBe(true);
      expect(openEntry).toHaveBeenCalledWith(expect.objectContaining({ name: "dir/nested.txt" }));
      expect(tree.toggleActive()).toBe(true);
      expect(highlighted()).toBeNull();

      setCursor("/work/dir");
      expect(tree.handleArrowKey(press("ArrowDown"))).toBe(true);
      expect(cursor()).toBe("/work/dir/nested.txt");
      expect(selection.selectEntry).not.toHaveBeenCalled();
      dispose();
    });
  });

  it("does nothing outside Tree view", () => {
    createRoot((dispose) => {
      const tree = createPaneTreeKeyboard({
        viewMode: () => "list",
        ...expandedTree(),
        selectedIndex: () => 0,
        selection: {
          selectEntry: vi.fn(),
          clearSelection: vi.fn(),
          moveCursor: vi.fn(),
          toggleCursorSelection: vi.fn(),
        },
        cursorPath: () => null,
        setCursorPath: vi.fn(),
        highlightedPath: () => null,
        setHighlightedPath: vi.fn(),
        isExpanded: () => true,
        toggleExpand: vi.fn(),
        openEntry: vi.fn(),
        scrollRowIntoView: vi.fn(),
        announce: vi.fn(),
        isolateEvents: false,
      });
      expect(tree.openActive()).toBe(false);
      expect(tree.toggleActive()).toBe(false);
      expect(tree.moveCursorBy(1)).toBe(false);
      expect(tree.activeEntry()).toBeNull();
      dispose();
    });
  });
});
