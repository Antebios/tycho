import { describe, expect, it } from "vitest";
import {
  addTerminalTab,
  nextTerminalTitle,
  removeTerminalTab,
  type TerminalTab,
} from "../../src/mainview/utils/terminalTabsHelpers";

function tab(id: string, title: string): TerminalTab {
  return { id, title };
}

describe("terminalTabsHelpers", () => {
  describe("addTerminalTab", () => {
    it("appends a tab to an empty list", () => {
      expect(addTerminalTab([], tab("a", "Terminal 1"))).toEqual([
        tab("a", "Terminal 1"),
      ]);
    });

    it("appends a tab to an existing list without mutating it", () => {
      const original = [tab("a", "Terminal 1")];
      const result = addTerminalTab(original, tab("b", "Terminal 2"));
      expect(result).toEqual([tab("a", "Terminal 1"), tab("b", "Terminal 2")]);
      expect(original).toEqual([tab("a", "Terminal 1")]);
    });
  });

  describe("removeTerminalTab", () => {
    it("is a no-op when the id isn't found", () => {
      const tabs = [tab("a", "Terminal 1")];
      expect(removeTerminalTab(tabs, "a", "missing")).toEqual({
        tabs,
        activeTabId: "a",
      });
    });

    it("removes a non-active tab and leaves the active id unchanged", () => {
      const tabs = [tab("a", "Terminal 1"), tab("b", "Terminal 2")];
      const result = removeTerminalTab(tabs, "a", "b");
      expect(result).toEqual({ tabs: [tab("a", "Terminal 1")], activeTabId: "a" });
    });

    it("removing the active middle tab activates the tab that shifts into its slot", () => {
      const tabs = [
        tab("a", "Terminal 1"),
        tab("b", "Terminal 2"),
        tab("c", "Terminal 3"),
      ];
      const result = removeTerminalTab(tabs, "b", "b");
      expect(result.tabs).toEqual([tab("a", "Terminal 1"), tab("c", "Terminal 3")]);
      expect(result.activeTabId).toBe("c");
    });

    it("removing the active first tab activates the new first tab", () => {
      const tabs = [tab("a", "Terminal 1"), tab("b", "Terminal 2")];
      const result = removeTerminalTab(tabs, "a", "a");
      expect(result.tabs).toEqual([tab("b", "Terminal 2")]);
      expect(result.activeTabId).toBe("b");
    });

    it("removing the last remaining tab leaves no active id", () => {
      const tabs = [tab("a", "Terminal 1")];
      const result = removeTerminalTab(tabs, "a", "a");
      expect(result).toEqual({ tabs: [], activeTabId: null });
    });
  });

  describe("nextTerminalTitle", () => {
    it("returns 'Terminal 1' for an empty list", () => {
      expect(nextTerminalTitle([])).toBe("Terminal 1");
    });

    it("increments past existing default-titled tabs", () => {
      const tabs = [tab("a", "Terminal 1"), tab("b", "Terminal 2")];
      expect(nextTerminalTitle(tabs)).toBe("Terminal 3");
    });

    it("reuses the lowest unused number when a gap exists", () => {
      const tabs = [tab("a", "Terminal 1"), tab("c", "Terminal 3")];
      expect(nextTerminalTitle(tabs)).toBe("Terminal 2");
    });

    it("ignores custom (non-default-pattern) titles", () => {
      const tabs = [tab("a", "My Shell")];
      expect(nextTerminalTitle(tabs)).toBe("Terminal 1");
    });
  });
});
