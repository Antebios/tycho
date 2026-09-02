import { describe, expect, it } from "vitest";
import {
  addToastToList,
  createToastEntry,
  DEFAULT_TOAST_DURATION_MS,
  removeToastFromList,
  resetToastIdCounterForTests,
  type ToastEntry,
} from "../../src/mainview/utils/toastStoreHelpers";

describe("toastStoreHelpers", () => {
  it("creates a toast entry with default variant and duration", () => {
    resetToastIdCounterForTests();
    const entry = createToastEntry({ message: "Copied 3 files" }, 1000);
    expect(entry).toEqual({
      id: "toast-1",
      message: "Copied 3 files",
      variant: "info",
      createdAt: 1000,
      durationMs: DEFAULT_TOAST_DURATION_MS,
      action: undefined,
    });
  });

  it("respects an explicit variant, duration, and action", () => {
    resetToastIdCounterForTests();
    const action = { label: "Undo", onAction: () => {} };
    const entry = createToastEntry(
      { message: "Deleted file.txt", variant: "warning", durationMs: null, action },
      2000,
    );
    expect(entry.variant).toBe("warning");
    expect(entry.durationMs).toBeNull();
    expect(entry.action).toBe(action);
  });

  it("increments ids across multiple entries", () => {
    resetToastIdCounterForTests();
    const first = createToastEntry({ message: "a" });
    const second = createToastEntry({ message: "b" });
    expect(first.id).toBe("toast-1");
    expect(second.id).toBe("toast-2");
  });

  it("adds and removes toasts from a list immutably", () => {
    const entry: ToastEntry = {
      id: "toast-1",
      message: "hello",
      variant: "info",
      createdAt: 0,
      durationMs: null,
    };
    const withEntry = addToastToList([], entry);
    expect(withEntry).toEqual([entry]);

    const emptied = removeToastFromList(withEntry, "toast-1");
    expect(emptied).toEqual([]);
    // original list reference is untouched
    expect(withEntry).toEqual([entry]);
  });

  it("removeToastFromList is a no-op when the id is not present", () => {
    const entry: ToastEntry = {
      id: "toast-1",
      message: "hello",
      variant: "info",
      createdAt: 0,
      durationMs: null,
    };
    const result = removeToastFromList([entry], "does-not-exist");
    expect(result).toEqual([entry]);
  });
});
