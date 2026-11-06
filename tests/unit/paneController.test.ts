import { createRoot, createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import {
  createPaneKeyHandler,
  type PaneKeyHandlerOptions,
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

const entry = (name: string, isDirectory = false): FileEntry =>
  ({ name, path: `/work/${name}`, isDirectory }) as FileEntry;

function harness(overrides: Partial<PaneKeyHandlerOptions> = {}) {
  const entries = [entry("a.txt"), entry("b.txt"), entry("c.txt")];
  const options: PaneKeyHandlerOptions = {
    isolateEvents: false,
    focusOrEnterPathEdit: vi.fn(),
    openCurrentFolderList: vi.fn(),
    treeKeys: [],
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
    getSelectedEntries: () => [entries[0]],
    copy: vi.fn(),
    cut: vi.fn(),
    currentPath: () => "/work",
    canPaste: () => true,
    paste: vi.fn(),
    rename: vi.fn(() => true),
    remove: vi.fn(() => true),
    openEntry: vi.fn(),
    goUp: vi.fn(),
    goBack: vi.fn(),
    goForward: vi.fn(),
    pageStep: () => 10,
    scrollRowIntoView: vi.fn(),
    ...overrides,
  };
  return { options, handle: createPaneKeyHandler(options) };
}

function press(key: string, init: KeyboardEventInit = {}, target?: HTMLElement) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  if (target) Object.defineProperty(event, "target", { value: target });
  vi.spyOn(event, "stopPropagation");
  return event;
}

describe("createPaneKeyHandler", () => {
  it("opens path edit on Ctrl+L but not with Shift or Alt", () => {
    const { options, handle } = harness();
    handle(press("l", { ctrlKey: true }));
    handle(press("L", { ctrlKey: true, shiftKey: true }));
    handle(press("l", { ctrlKey: true, altKey: true }));
    expect(options.focusOrEnterPathEdit).toHaveBeenCalledTimes(1);
  });

  it("handles Ctrl+L even while a modal is open, but nothing else", () => {
    const { options, handle } = harness({ isModalOpen: () => true });
    handle(press("l", { ctrlKey: true }));
    handle(press("Delete"));
    expect(options.focusOrEnterPathEdit).toHaveBeenCalledTimes(1);
    expect(options.remove).not.toHaveBeenCalled();
  });

  it("Shift+Delete deletes permanently; Delete moves to Trash", () => {
    const { options, handle } = harness();
    handle(press("Delete"));
    handle(press("Delete", { shiftKey: true }));
    expect(options.remove).toHaveBeenNthCalledWith(1, false);
    expect(options.remove).toHaveBeenNthCalledWith(2, true);
  });

  it("treats clipboard letters case-insensitively", () => {
    const { options, handle } = harness();
    handle(press("C", { ctrlKey: true }));
    handle(press("x", { metaKey: true }));
    handle(press("V", { ctrlKey: true }));
    expect(options.copy).toHaveBeenCalledTimes(1);
    expect(options.cut).toHaveBeenCalledTimes(1);
    expect(options.paste).toHaveBeenCalledWith("/work");
  });

  it("stops propagation only when isolating events", () => {
    const isolated = harness({ isolateEvents: true });
    const shared = harness();
    const first = press("Escape");
    const second = press("Escape");
    isolated.handle(first);
    shared.handle(second);
    expect(first.stopPropagation).toHaveBeenCalled();
    expect(second.stopPropagation).not.toHaveBeenCalled();
    expect(shared.options.selection.clearSelection).toHaveBeenCalled();
  });

  it("does not prevent F2 when rename does not start", () => {
    const { handle } = harness({ rename: () => false });
    const event = press("F2");
    handle(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("lets a consuming Tree view handler win before the cursor model", () => {
    const tree = vi.fn(() => true);
    const { options, handle } = harness({ treeKeys: [tree] });
    handle(press("ArrowDown"));
    expect(tree).toHaveBeenCalled();
    expect(options.selection.selectEntry).not.toHaveBeenCalled();
  });

  it("dispatches cursor, history, and open actions", () => {
    const { options, handle } = harness();
    handle(press("ArrowDown"));
    handle(press("ArrowLeft", { altKey: true }));
    handle(press("ArrowUp", { altKey: true }));
    handle(press("Enter"));
    expect(options.selection.selectEntry).toHaveBeenCalledWith(1);
    expect(options.goBack).toHaveBeenCalled();
    expect(options.goUp).toHaveBeenCalled();
    expect(options.openEntry).toHaveBeenCalledWith(expect.objectContaining({ name: "a.txt" }));
  });

  it("ignores keys typed into inputs and Enter on buttons", () => {
    const { options, handle } = harness();
    handle(press("Delete", {}, document.createElement("input")));
    const button = document.createElement("button");
    handle(press("Enter", {}, button));
    expect(options.remove).not.toHaveBeenCalled();
    expect(options.openEntry).not.toHaveBeenCalled();
  });

  it("opens the folder list on Alt+Down and focuses the pane first", () => {
    const focusPane = vi.fn();
    const { options, handle } = harness({ focusPane });
    handle(press("ArrowDown", { altKey: true }));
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
        rows: () => rows,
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
});
