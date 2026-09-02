import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DRAG_SCROLL_EDGE_PX,
  DRAG_SCROLL_MAX_SPEED_PX,
  EDGE_HANDOFF_MARGIN_PX,
  fileDragState,
  findDragScrollContainer,
  HOVER_EXPAND_DELAY_MS,
  isInvalidFileDrop,
  isPointerOutsideViewport,
  normalizeDragPath,
  resolveDragScrollStep,
  resolveFileDropTarget,
  resolveHoverExpandTarget,
} from "../../src/mainview/state/fileDragState";

describe("fileDragState path guards", () => {
  it("normalizes separators and trailing slashes", () => {
    expect(normalizeDragPath("C:\\Users\\me\\docs\\")).toBe("C:/Users/me/docs");
    expect(normalizeDragPath("/")).toBe("/");
  });

  it("rejects moving an item back to its current parent", () => {
    expect(isInvalidFileDrop(["/work/report.txt"], "/work")).toBe(true);
  });

  it("rejects dropping a directory into itself or a descendant", () => {
    expect(isInvalidFileDrop(["/work/project"], "/work/project")).toBe(true);
    expect(isInvalidFileDrop(["/work/project"], "/work/project/src")).toBe(true);
  });

  it("allows a different destination", () => {
    expect(isInvalidFileDrop(["/work/report.txt"], "/archive")).toBe(false);
  });

  it("allows copying an item into its current directory", () => {
    expect(isInvalidFileDrop(["/work/report.txt"], "/work", "copy")).toBe(false);
  });

  it("rejects a target invalid for any item in a multi-selection", () => {
    expect(
      isInvalidFileDrop(
        ["/work/one.txt", "/archive/folder"],
        "/archive/folder/child",
      ),
    ).toBe(true);
  });
});

describe("OS drag handoff boundary", () => {
  const width = 1200;
  const height = 800;

  it("keeps the drag internal well inside the window", () => {
    expect(isPointerOutsideViewport(600, 400, width, height)).toBe(false);
    expect(
      isPointerOutsideViewport(
        EDGE_HANDOFF_MARGIN_PX,
        EDGE_HANDOFF_MARGIN_PX,
        width,
        height,
      ),
    ).toBe(false);
  });

  it("hands off at every edge", () => {
    expect(isPointerOutsideViewport(1, 400, width, height)).toBe(true);
    expect(isPointerOutsideViewport(600, 1, width, height)).toBe(true);
    expect(isPointerOutsideViewport(width - 1, 400, width, height)).toBe(true);
    expect(isPointerOutsideViewport(600, height - 1, width, height)).toBe(true);
  });

  it("hands off past the edge, where WebView2 reports out-of-range points", () => {
    expect(isPointerOutsideViewport(-40, 400, width, height)).toBe(true);
    expect(isPointerOutsideViewport(600, height + 40, width, height)).toBe(true);
  });

  it("hands off in the corners", () => {
    expect(isPointerOutsideViewport(0, 0, width, height)).toBe(true);
    expect(isPointerOutsideViewport(width, height, width, height)).toBe(true);
  });

  it("honours a custom margin", () => {
    expect(isPointerOutsideViewport(20, 400, width, height, 32)).toBe(true);
    expect(isPointerOutsideViewport(20, 400, width, height, 8)).toBe(false);
  });
});

describe("external (OS-originated) drops", () => {
  // Tauri owns the webview's drop target, so drags coming in from Explorer
  // arrive as `tauri://drag-drop` events carrying only a pointer position.
  // These tests cover the resulting preview state, which is what tells the
  // panes to render their drop highlight.
  const stubHitTest = (element: Element | null) => {
    const original = document.elementFromPoint;
    document.elementFromPoint = () => element;
    return () => {
      document.elementFromPoint = original;
    };
  };

  afterEach(() => {
    fileDragState.clearExternalDrop();
    document.body.innerHTML = "";
  });

  it("previews the pane root under the pointer", () => {
    const pane = document.createElement("section");
    pane.dataset.pane = "secondary";
    pane.dataset.filePaneRoot = "C:/target";
    document.body.appendChild(pane);
    const restore = stubHitTest(pane);

    try {
      expect(fileDragState.previewExternalDrop(10, 10, ["D:/source/a.txt"])).toEqual(
        { pane: "secondary", directory: "C:/target" },
      );
      expect(fileDragState.preview()).toEqual({
        pane: "secondary",
        directory: "C:/target",
      });
      expect(fileDragState.isActive()).toBe(true);
    } finally {
      restore();
    }
  });

  it("does not treat a synthetic Tree group as a pane-root drop target", () => {
    const pane = document.createElement("section");
    pane.dataset.pane = "secondary";
    pane.dataset.filePaneRoot = "C:/target";
    const group = document.createElement("div");
    group.dataset.treeGroup = "directories";
    pane.appendChild(group);
    document.body.appendChild(pane);
    const restore = stubHitTest(group);

    try {
      expect(
        resolveFileDropTarget(10, 10, ["D:/source/a.txt"], "copy"),
      ).toBeNull();
    } finally {
      restore();
    }
  });

  it("stays active with no preview when the pointer misses every pane", () => {
    const restore = stubHitTest(null);

    try {
      expect(fileDragState.previewExternalDrop(10, 10, [])).toBeNull();
      expect(fileDragState.preview()).toBeNull();
      // Still "active": the OS drag is in flight, it just has nowhere to land.
      expect(fileDragState.isActive()).toBe(true);
    } finally {
      restore();
    }
  });

  it("clears both the preview and the active flag on leave", () => {
    const pane = document.createElement("section");
    pane.dataset.pane = "primary";
    pane.dataset.filePaneRoot = "C:/target";
    document.body.appendChild(pane);
    const restore = stubHitTest(pane);

    try {
      fileDragState.previewExternalDrop(10, 10, []);
      fileDragState.clearExternalDrop();
      expect(fileDragState.preview()).toBeNull();
      expect(fileDragState.isActive()).toBe(false);
    } finally {
      restore();
    }
  });
});

describe("drag-edge auto-scroll", () => {
  // The scroller's box, in viewport coordinates.
  const top = 100;
  const bottom = 500;

  it("stays still in the middle of the list", () => {
    expect(resolveDragScrollStep(300, top, bottom)).toBe(0);
  });

  it("scrolls up near the top edge and down near the bottom edge", () => {
    expect(resolveDragScrollStep(top + 4, top, bottom)).toBeLessThan(0);
    expect(resolveDragScrollStep(bottom - 4, top, bottom)).toBeGreaterThan(0);
  });

  it("ramps up as the pointer approaches the edge", () => {
    const nearEdge = resolveDragScrollStep(top + 2, top, bottom);
    const farFromEdge = resolveDragScrollStep(
      top + DRAG_SCROLL_EDGE_PX - 2,
      top,
      bottom,
    );
    expect(Math.abs(nearEdge)).toBeGreaterThan(Math.abs(farFromEdge));
  });

  it("caps the speed at the edge itself", () => {
    expect(resolveDragScrollStep(top, top, bottom)).toBe(
      -DRAG_SCROLL_MAX_SPEED_PX,
    );
    expect(resolveDragScrollStep(bottom, top, bottom)).toBe(
      DRAG_SCROLL_MAX_SPEED_PX,
    );
  });

  it("never scrolls for a pointer outside the scroller", () => {
    expect(resolveDragScrollStep(top - 10, top, bottom)).toBe(0);
    expect(resolveDragScrollStep(bottom + 10, top, bottom)).toBe(0);
  });

  it("shrinks the hot zones rather than overlapping them on a short pane", () => {
    // 40px tall: two full 48px zones would each cover the whole list, so the
    // top zone would win everywhere and the list could only ever scroll up.
    // Halving them keeps both directions reachable and meeting in the middle.
    expect(resolveDragScrollStep(119, 100, 140)).toBeLessThan(0);
    expect(resolveDragScrollStep(120, 100, 140)).toBe(0);
    expect(resolveDragScrollStep(121, 100, 140)).toBeGreaterThan(0);
  });

  it("does nothing for a collapsed (zero height) scroller", () => {
    expect(resolveDragScrollStep(100, 100, 100)).toBe(0);
  });
});

describe("drag scroll container discovery", () => {
  const makeScroller = (scrollable: boolean) => {
    const element = document.createElement("div");
    element.style.overflowY = scrollable ? "auto" : "hidden";
    Object.defineProperty(element, "scrollHeight", { value: 1000 });
    Object.defineProperty(element, "clientHeight", { value: 400 });
    return element;
  };

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("finds the nearest scrolling ancestor of the hovered row", () => {
    const pane = document.createElement("section");
    pane.dataset.filePaneRoot = "C:/target";
    const wrap = makeScroller(true);
    const row = document.createElement("div");
    wrap.appendChild(row);
    pane.appendChild(wrap);
    document.body.appendChild(pane);

    expect(findDragScrollContainer(row)).toBe(wrap);
  });

  it("ignores an ancestor that cannot scroll", () => {
    const pane = document.createElement("section");
    pane.dataset.filePaneRoot = "C:/target";
    const wrap = makeScroller(false);
    const row = document.createElement("div");
    wrap.appendChild(row);
    pane.appendChild(wrap);
    document.body.appendChild(pane);

    expect(findDragScrollContainer(row)).toBeNull();
  });

  it("stops at the pane boundary so the shell around it never scrolls", () => {
    const shell = makeScroller(true);
    const pane = document.createElement("section");
    pane.dataset.filePaneRoot = "C:/target";
    const row = document.createElement("div");
    pane.appendChild(row);
    shell.appendChild(pane);
    document.body.appendChild(shell);

    expect(findDragScrollContainer(row)).toBeNull();
  });

  it("returns nothing when the pointer hit nothing", () => {
    expect(findDragScrollContainer(null)).toBeNull();
  });
});

describe("hover-to-expand (spring-loaded folders)", () => {
  const buildPane = () => {
    const pane = document.createElement("section");
    pane.dataset.pane = "primary";
    pane.dataset.filePaneRoot = "C:/target";

    const folder = document.createElement("div");
    folder.dataset.fileEntry = "";
    folder.dataset.fileDirectory = "true";
    folder.dataset.filePath = "C:/target/docs";

    const file = document.createElement("div");
    file.dataset.fileEntry = "";
    file.dataset.fileDirectory = "false";
    file.dataset.filePath = "C:/target/notes.txt";

    pane.append(folder, file);
    document.body.appendChild(pane);
    return { pane, folder, file };
  };

  const stubHitTest = (element: Element | null) => {
    const original = document.elementFromPoint;
    document.elementFromPoint = () => element;
    return () => {
      document.elementFromPoint = original;
    };
  };

  afterEach(() => {
    fileDragState.clearExternalDrop();
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  it("resolves only directory rows, never the pane background", () => {
    const { pane, folder, file } = buildPane();

    expect(resolveHoverExpandTarget(0, 0, [], "copy")).toBeNull();

    let restore = stubHitTest(folder);
    expect(resolveHoverExpandTarget(0, 0, [], "copy")).toEqual({
      pane: "primary",
      directory: "C:/target/docs",
    });
    restore();

    restore = stubHitTest(file);
    expect(resolveHoverExpandTarget(0, 0, [], "copy")).toBeNull();
    restore();

    // The background is already the open directory — nothing to spring open.
    restore = stubHitTest(pane);
    expect(resolveHoverExpandTarget(0, 0, [], "copy")).toBeNull();
    restore();
  });

  it("refuses to spring open a folder that is being dragged", () => {
    const { folder } = buildPane();
    const restore = stubHitTest(folder);

    try {
      expect(
        resolveHoverExpandTarget(0, 0, ["C:/target/docs"], "copy"),
      ).toBeNull();
    } finally {
      restore();
    }
  });

  it("opens the hovered folder once the dwell time elapses", () => {
    vi.useFakeTimers();
    const opened: string[] = [];
    const dispose = fileDragState.configureHoverExpand("primary", (directory) =>
      opened.push(directory),
    );
    const { folder } = buildPane();
    const restore = stubHitTest(folder);

    try {
      fileDragState.previewExternalDrop(10, 10, []);
      vi.advanceTimersByTime(HOVER_EXPAND_DELAY_MS - 1);
      expect(opened).toEqual([]);

      vi.advanceTimersByTime(1);
      expect(opened).toEqual(["C:/target/docs"]);

      // Resting on the same folder must not reopen it over and over.
      fileDragState.previewExternalDrop(10, 10, []);
      vi.advanceTimersByTime(HOVER_EXPAND_DELAY_MS * 2);
      expect(opened).toEqual(["C:/target/docs"]);
    } finally {
      restore();
      dispose();
    }
  });

  it("cancels the countdown when the drag leaves the folder", () => {
    vi.useFakeTimers();
    const opened: string[] = [];
    const dispose = fileDragState.configureHoverExpand("primary", (directory) =>
      opened.push(directory),
    );
    const { folder, file } = buildPane();

    let restore = stubHitTest(folder);
    fileDragState.previewExternalDrop(10, 10, []);
    vi.advanceTimersByTime(HOVER_EXPAND_DELAY_MS / 2);
    restore();

    restore = stubHitTest(file);
    fileDragState.previewExternalDrop(10, 40, []);
    vi.advanceTimersByTime(HOVER_EXPAND_DELAY_MS * 2);
    restore();

    expect(opened).toEqual([]);
    dispose();
  });

  it("cancels the countdown when the drag ends", () => {
    vi.useFakeTimers();
    const opened: string[] = [];
    const dispose = fileDragState.configureHoverExpand("primary", (directory) =>
      opened.push(directory),
    );
    const { folder } = buildPane();
    const restore = stubHitTest(folder);

    try {
      fileDragState.previewExternalDrop(10, 10, []);
      fileDragState.clearExternalDrop();
      vi.advanceTimersByTime(HOVER_EXPAND_DELAY_MS * 2);
      expect(opened).toEqual([]);
    } finally {
      restore();
      dispose();
    }
  });

  it("stops firing once the pane unregisters its handler", () => {
    vi.useFakeTimers();
    const opened: string[] = [];
    fileDragState.configureHoverExpand("primary", (directory) =>
      opened.push(directory),
    )();
    const { folder } = buildPane();
    const restore = stubHitTest(folder);

    try {
      fileDragState.previewExternalDrop(10, 10, []);
      vi.advanceTimersByTime(HOVER_EXPAND_DELAY_MS * 2);
      expect(opened).toEqual([]);
    } finally {
      restore();
    }
  });
});
