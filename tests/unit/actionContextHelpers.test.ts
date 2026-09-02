import { describe, expect, it } from "vitest";
import { createFileActionContext } from "../../src/mainview/utils/actionContextHelpers";
import type { FileEntry } from "../../src/types/tauri.types";

const fileEntry: FileEntry = {
  name: "notes.txt",
  path: "C:\\work\\notes.txt",
  isDirectory: false,
  size: 12,
  modified: "2026-08-14T00:00:00.000Z",
};

const directoryEntry: FileEntry = {
  name: "docs",
  path: "C:\\work\\docs",
  isDirectory: true,
  size: 0,
  modified: "2026-08-14T00:00:00.000Z",
};

describe("createFileActionContext", () => {
  it("describes a file selection with pointer details", () => {
    expect(
      createFileActionContext({
        entries: [fileEntry],
        containingDirectory: "C:\\work",
        screenPosition: { x: 8, y: 12 },
        modifiers: { alt: false, control: true, meta: false, shift: true },
      }),
    ).toMatchObject({
      selectedPaths: [fileEntry.path],
      selectionKind: "files",
      contentTypes: ["Text"],
      surface: "context-menu",
      screenPosition: { x: 8, y: 12 },
      modifiers: { control: true, shift: true },
    });
  });

  it("distinguishes directory and mixed selections", () => {
    const options = {
      containingDirectory: "C:\\work",
      screenPosition: null,
      modifiers: { alt: false, control: false, meta: false, shift: false },
    };

    expect(
      createFileActionContext({ ...options, entries: [directoryEntry] }),
    ).toMatchObject({ selectionKind: "directories", contentTypes: ["Directory"] });
    expect(
      createFileActionContext({ ...options, entries: [fileEntry, directoryEntry] }),
    ).toMatchObject({ selectionKind: "mixed", contentTypes: ["Text", "Directory"] });
  });
});