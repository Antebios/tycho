import { describe, expect, it, vi } from "vitest";
import { createStore } from "solid-js/store";

vi.mock("../../src/mainview/state/explorerStore", () => ({
  explorerStore: { state: { selectedPath: null } },
}));

vi.mock("../../src/mainview/state/directoryTabsStore", () => ({
  directoryTabsStore: {
    getActivePresentation: () => null,
    state: { activeTabId: null },
    updateTabPresentation: () => undefined,
  },
}));

vi.mock("../../src/mainview/state/filterOptionsStore", () => ({
  filterOptionsStore: {
    state: {
      mode: "regex",
      caseSensitive: false,
      wholeWord: false,
      invert: false,
    },
  },
}));

import {
  createFileListController,
} from "../../src/mainview/state/fileListStore";
import {
  createDefaultListerPresentationState,
  type ListerPresentationState,
} from "../../src/mainview/utils/listerPresentationHelpers";

describe("file-list controller presentation callbacks", () => {
  it("shares a listing across selection reads and refreshes it on filter changes", () => {
    const [presentation, update] = createStore(createDefaultListerPresentationState());
    const controller = createFileListController({
      getActivePresentation: () => presentation,
      updateActivePresentation: update,
    });
    const readHidden = vi.fn(() => false);
    controller.actions.setEntries([{
      name: "lib.so", path: "/lib/lib.so", isDirectory: false, size: 1, modified: 1,
      created: 0, accessed: 0, readonly: false, get hidden() { return readHidden(); },
    }]);
    expect(controller.presentedEntries().flatEntries).toHaveLength(1);
    readHidden.mockClear();
    controller.actions.selectEntry(0);
    expect(controller.filteredAndSortedEntries()[0].name).toBe("lib.so");
    expect(readHidden).not.toHaveBeenCalled();
    controller.actions.setFilterText("unmatched");
    expect(controller.filteredAndSortedEntries()).toHaveLength(0);
    expect(controller.treeEntries()).toHaveLength(0);
    controller.actions.setFilterText("lib");
    expect(controller.treeEntries()[0].name).toBe("lib.so");
    expect(readHidden).not.toHaveBeenCalled();
  });

  it("keeps sort and filter state isolated for same-path active tabs", () => {
    const presentations = new Map<string, ListerPresentationState>([
      ["left", createDefaultListerPresentationState()],
      ["right", createDefaultListerPresentationState()],
    ]);
    let activeTabId = "left";

    const controller = createFileListController({
      getActivePresentation: () => presentations.get(activeTabId) ?? null,
      updateActivePresentation: (update) => {
        const current = presentations.get(activeTabId);
        if (!current) return;
        presentations.set(activeTabId, { ...current, ...update });
      },
    });

    controller.actions.restoreTabViewState();
    controller.actions.setSortBy("size");

    activeTabId = "right";
    controller.actions.restoreTabViewState();
    controller.actions.setFilterText("invoice");

    expect(presentations.get("left")).toMatchObject({
      sortBy: "size",
      sortAsc: true,
      filterText: "",
    });
    expect(presentations.get("right")).toMatchObject({
      sortBy: "name",
      sortAsc: true,
      filterText: "invoice",
    });

    activeTabId = "left";
    controller.actions.restoreTabViewState();
    expect(controller.activePresentation()).toMatchObject({
      sortBy: "size",
      sortAsc: true,
      filterText: "",
    });
  });

  it("uses the active presentation selector and clears selection on reordering", () => {
    const [presentation, setPresentation] = createStore({
      ...createDefaultListerPresentationState(), filterText: "txt",
    });
    const controller = createFileListController({
      getActivePresentation: () => presentation,
      updateActivePresentation: setPresentation,
    });

    controller.actions.restoreTabViewState();
    controller.actions.setEntries([
      { name: "zeta", path: "/zeta", isDirectory: true, size: 0, modified: 1, created: 0, accessed: 0, readonly: false },
      { name: "beta.txt", path: "/beta.txt", isDirectory: false, size: 1, modified: 2, created: 0, accessed: 0, readonly: false },
      { name: "alpha.txt", path: "/alpha.txt", isDirectory: false, size: 1, modified: 3, created: 0, accessed: 0, readonly: false },
    ]);

    expect(controller.filteredAndSortedEntries().map((entry) => entry.name)).toEqual([
      "alpha.txt",
      "beta.txt",
    ]);

    controller.actions.selectEntry(0);
    controller.actions.toggleSortDir();

    expect(controller.filteredAndSortedEntries().map((entry) => entry.name)).toEqual([
      "beta.txt",
      "alpha.txt",
    ]);
    expect(controller.state.selectedIndex).toBeNull();
    expect(controller.state.selectedIndices).toEqual([]);
  });

  it("exposes presented sections while preserving their flat operation order", () => {
    const presentation = createDefaultListerPresentationState();
    const controller = createFileListController({
      getActivePresentation: () => presentation,
      updateActivePresentation: (update) => Object.assign(presentation, update),
    });

    controller.actions.setEntries([
      { name: "folder", path: "/folder", isDirectory: true, size: 0, modified: 1, created: 0, accessed: 0, readonly: false },
      { name: "file.txt", path: "/file.txt", isDirectory: false, size: 1, modified: 2, created: 0, accessed: 0, readonly: false },
    ]);

    expect(controller.presentedEntries().sections).toMatchObject([
      { kind: "directories", label: "Directories", visibleCount: 1 },
      { kind: "files", label: "Files", visibleCount: 1 },
    ]);
    expect(controller.presentedEntries().flatEntries.map(({ entry }) => entry.path)).toEqual([
      "/folder",
      "/file.txt",
    ]);
  });

  it("preserves surviving path selections during background reconciliation", () => {
    const presentation = createDefaultListerPresentationState();
    const controller = createFileListController({
      getActivePresentation: () => presentation,
      updateActivePresentation: (update) => Object.assign(presentation, update),
    });
    const alpha = { name: "alpha.txt", path: "/alpha.txt", isDirectory: false, hidden: false, size: 1, modified: 1, created: 0, accessed: 0, readonly: false };
    const beta = { name: "beta.txt", path: "/beta.txt", isDirectory: false, hidden: false, size: 1, modified: 1, created: 0, accessed: 0, readonly: false };
    const gamma = { name: "gamma.txt", path: "/gamma.txt", isDirectory: false, hidden: false, size: 1, modified: 1, created: 0, accessed: 0, readonly: false };

    controller.actions.setEntries([alpha, beta, gamma]);
    const [originalAlpha, , originalGamma] = controller.state.entries;
    controller.actions.selectEntries([0, 2]);
    expect(controller.state.selectedIndices).toEqual([0, 2]);
    controller.actions.reconcileEntries([
      { ...gamma },
      { ...alpha },
    ]);

    expect(controller.state.entries[0]).toBe(originalGamma);
    expect(controller.state.entries[1]).toBe(originalAlpha);
    expect(controller.state.selectedIndices).toEqual([0, 1]);
    expect(controller.state.selectedIndex).toBe(1);
    expect(controller.state.selectionAnchor).toBe(1);
    expect(controller.state.isLoading).toBe(false);

    controller.actions.reconcileEntries([{ ...alpha }]);

    expect(controller.state.selectedIndices).toEqual([0]);
    expect(controller.state.selectedIndex).toBe(0);
    expect(controller.state.selectionAnchor).toBe(0);
  });

  it("clears selection when toggling a tab-owned section collapse state", () => {
    const presentation = createDefaultListerPresentationState();
    const controller = createFileListController({
      getActivePresentation: () => presentation,
      updateActivePresentation: (update) => Object.assign(presentation, update),
    });

    controller.actions.selectEntry(0);
    controller.actions.toggleSectionCollapsed("directories");

    expect(presentation.collapsedSections.directories).toBe(true);
    expect(controller.state.selectedIndices).toEqual([]);
    expect(controller.state.selectedIndex).toBeNull();
  });
});