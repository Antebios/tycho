import { describe, expect, it } from "vitest";
import {
  insertTabIntoList,
  removeTabFromList,
  resolveExplorerSourceId,
  resolvePaneEmptiedAction,
} from "../../src/mainview/state/directoryTabsStoreHelpers";
import type { DirectoryTab } from "../../src/mainview/state/directoryTabsStore";
import { createDefaultListerPresentationState } from "../../src/mainview/utils/listerPresentationHelpers";

function makeTab(id: string, path = `/${id}`): DirectoryTab {
  return {
    id,
    path,
    label: id,
    explorerSourceId: null,
    presentation: createDefaultListerPresentationState(),
    history: [path],
    historyIndex: 0,
  };
}

describe("removeTabFromList", () => {
  it("removes a non-active tab, keeping the active tab unchanged", () => {
    const tabs = [makeTab("a"), makeTab("b"), makeTab("c")];
    const result = removeTabFromList(tabs, "a", "b");
    expect(result.tabs.map((t) => t.id)).toEqual(["a", "c"]);
    expect(result.activeTabId).toBe("a");
    expect(result.removed?.id).toBe("b");
  });

  it("removes the active tab, falling back to the tab that took its slot", () => {
    const tabs = [makeTab("a"), makeTab("b"), makeTab("c")];
    const result = removeTabFromList(tabs, "b", "b");
    expect(result.tabs.map((t) => t.id)).toEqual(["a", "c"]);
    expect(result.activeTabId).toBe("c");
  });

  it("removes the active tab when it's the last one, falling back to the new last tab", () => {
    const tabs = [makeTab("a"), makeTab("b"), makeTab("c")];
    const result = removeTabFromList(tabs, "c", "c");
    expect(result.tabs.map((t) => t.id)).toEqual(["a", "b"]);
    expect(result.activeTabId).toBe("b");
  });

  it("removes the only tab, leaving an empty list and null active id", () => {
    const tabs = [makeTab("a")];
    const result = removeTabFromList(tabs, "a", "a");
    expect(result.tabs).toEqual([]);
    expect(result.activeTabId).toBeNull();
    expect(result.removed?.id).toBe("a");
  });

  it("returns unchanged state and null removed when the tab isn't found", () => {
    const tabs = [makeTab("a"), makeTab("b")];
    const result = removeTabFromList(tabs, "a", "does-not-exist");
    expect(result.tabs).toBe(tabs);
    expect(result.activeTabId).toBe("a");
    expect(result.removed).toBeNull();
  });
});

describe("insertTabIntoList", () => {
  it("inserts before the target tab", () => {
    const tabs = [makeTab("a"), makeTab("b")];
    const result = insertTabIntoList(tabs, makeTab("x"), "b", "before");
    expect(result.map((t) => t.id)).toEqual(["a", "x", "b"]);
  });

  it("inserts after the target tab", () => {
    const tabs = [makeTab("a"), makeTab("b")];
    const result = insertTabIntoList(tabs, makeTab("x"), "a", "after");
    expect(result.map((t) => t.id)).toEqual(["a", "x", "b"]);
  });

  it("appends to the end when atTabId is null (context-menu path)", () => {
    const tabs = [makeTab("a"), makeTab("b")];
    const result = insertTabIntoList(tabs, makeTab("x"), null, "after");
    expect(result.map((t) => t.id)).toEqual(["a", "b", "x"]);
  });

  it("appends to the end when atTabId isn't found", () => {
    const tabs = [makeTab("a"), makeTab("b")];
    const result = insertTabIntoList(
      tabs,
      makeTab("x"),
      "missing",
      "before",
    );
    expect(result.map((t) => t.id)).toEqual(["a", "b", "x"]);
  });

  it("inserts into an empty list", () => {
    const result = insertTabIntoList([], makeTab("x"), null, "after");
    expect(result.map((t) => t.id)).toEqual(["x"]);
  });
});

describe("resolvePaneEmptiedAction", () => {
  it("returns 'none' when tabs remain in the source pane", () => {
    expect(resolvePaneEmptiedAction("primary", 1)).toBe("none");
    expect(resolvePaneEmptiedAction("secondary", 2)).toBe("none");
  });

  it("returns 'close-split' when the secondary pane is emptied", () => {
    expect(resolvePaneEmptiedAction("secondary", 0)).toBe("close-split");
  });

  it("returns 'promote-secondary' when the primary pane is emptied", () => {
    expect(resolvePaneEmptiedAction("primary", 0)).toBe("promote-secondary");
  });
});

describe("resolveExplorerSourceId", () => {
  it("preserves the current source when no override is supplied", () => {
    expect(resolveExplorerSourceId("places")).toBe("places");
  });

  it("replaces the current source when a section is supplied", () => {
    expect(
      resolveExplorerSourceId("places", { explorerSourceId: "favorites" }),
    ).toBe("favorites");
  });

  it("clears the current source when null is supplied", () => {
    expect(resolveExplorerSourceId("places", { explorerSourceId: null })).toBeNull();
  });
});
