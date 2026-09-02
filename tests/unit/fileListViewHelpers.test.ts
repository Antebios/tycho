import { describe, it, expect } from "vitest";
import {
  validateLeafName,
  buildChildPath,
  buildErrorFeedbackMessage,
  buildPasteSuccessMessage,
  suppressMiddleClickAutoscroll,
} from "../../src/mainview/utils/fileListViewHelpers";
import type {
  FileOperationRequest,
  FileOperationResponse,
} from "../../src/types/tauri.types";

// UT-FILELIST-010
// Regression: Chromium starts middle-click autoscroll on mousedown inside a
// scrollable pane and then swallows the matching mouseup, so `auxclick` never
// fires and middle-click-to-open-in-a-new-tab silently did nothing.
describe("suppressMiddleClickAutoscroll", () => {
  function setup() {
    document.body.innerHTML = `
      <div id="pane">
        <table><tbody>
          <tr id="row" data-file-entry data-file-path="/docs" data-file-directory="true">
            <td id="cell">docs</td>
          </tr>
        </tbody></table>
        <div id="empty">blank space</div>
      </div>
    `;
    return {
      cell: document.getElementById("cell")!,
      empty: document.getElementById("empty")!,
    };
  }

  function press(target: Element, button: number) {
    const event = new MouseEvent("mousedown", {
      button,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
    suppressMiddleClickAutoscroll(event);
    return event;
  }

  it("cancels the default for a middle-click on a file entry", () => {
    const { cell } = setup();
    expect(press(cell, 1).defaultPrevented).toBe(true);
  });

  it("leaves left-clicks on a file entry alone", () => {
    const { cell } = setup();
    expect(press(cell, 0).defaultPrevented).toBe(false);
  });

  it("leaves right-clicks on a file entry alone", () => {
    const { cell } = setup();
    expect(press(cell, 2).defaultPrevented).toBe(false);
  });

  it("keeps autoscroll working when the middle-click misses a file entry", () => {
    const { empty } = setup();
    expect(press(empty, 1).defaultPrevented).toBe(false);
  });
});

// UT-FILELIST-001
describe("validateLeafName", () => {
  it("returns ok with the trimmed name for a valid input", () => {
    const result = validateLeafName("  hello.txt  ");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.name).toBe("hello.txt");
  });

  it("returns ok for a name with no extension", () => {
    const result = validateLeafName("my-folder");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.name).toBe("my-folder");
  });

  it("rejects an empty string", () => {
    const result = validateLeafName("");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/empty/i);
  });

  it("rejects a whitespace-only string", () => {
    const result = validateLeafName("   ");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/empty/i);
  });

  it("rejects a forward-slash in the name", () => {
    const result = validateLeafName("a/b");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/separator/i);
  });

  it("rejects a backslash in the name", () => {
    const result = validateLeafName("a\\b");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/separator/i);
  });
});

// UT-FILELIST-002
describe("buildChildPath", () => {
  it("uses backslash separator on Windows-style paths", () => {
    expect(buildChildPath("C:\\Users\\richard", "file.txt")).toBe(
      "C:\\Users\\richard\\file.txt",
    );
  });

  it("uses forward-slash separator on POSIX-style paths", () => {
    expect(buildChildPath("/home/richard", "file.txt")).toBe(
      "/home/richard/file.txt",
    );
  });

  it("does not double-up separator when directory already ends with /", () => {
    expect(buildChildPath("/home/richard/", "file.txt")).toBe(
      "/home/richard/file.txt",
    );
  });

  it("does not double-up separator when directory already ends with \\", () => {
    expect(buildChildPath("C:\\Users\\", "file.txt")).toBe(
      "C:\\Users\\file.txt",
    );
  });

  it("returns name alone when directory is empty string", () => {
    expect(buildChildPath("", "orphan.txt")).toBe("orphan.txt");
  });
});

// UT-FILELIST-003
describe("buildErrorFeedbackMessage", () => {
  function makeResponse(error: string): FileOperationResponse {
    return {
      success: false,
      operation: "rename",
      error,
      sourcePath: null,
      targetPath: null,
    };
  }

  it('returns "already exists" message when error mentions exist', () => {
    const op: FileOperationRequest = {
      kind: "rename",
      path: "/a",
      newName: "b",
    };
    const msg = buildErrorFeedbackMessage(
      makeResponse("file already exists"),
      op,
    );
    expect(msg).toMatch(/already exists/i);
  });

  it('returns "permission denied" message when error mentions access denied', () => {
    const op: FileOperationRequest = { kind: "delete", path: "/a" };
    const msg = buildErrorFeedbackMessage(
      makeResponse("Access is denied."),
      op,
    );
    expect(msg).toMatch(/permission denied/i);
  });

  it('returns "not found" message when error mentions no such file', () => {
    const op: FileOperationRequest = { kind: "delete", path: "/a" };
    const msg = buildErrorFeedbackMessage(makeResponse("no such file"), op);
    expect(msg).toMatch(/not found/i);
  });

  it("prefixes rename-specific message with Rename failed", () => {
    const op: FileOperationRequest = {
      kind: "rename",
      path: "/a",
      newName: "b",
    };
    const msg = buildErrorFeedbackMessage(
      makeResponse("something went wrong"),
      op,
    );
    expect(msg).toMatch(/^Rename failed/);
  });

  it("prefixes delete-specific message with Delete failed", () => {
    const op: FileOperationRequest = { kind: "delete", path: "/a" };
    const msg = buildErrorFeedbackMessage(
      makeResponse("something went wrong"),
      op,
    );
    expect(msg).toMatch(/^Delete failed/);
  });

  it("prefixes newFile with Create failed", () => {
    const op: FileOperationRequest = {
      kind: "newFile",
      directory: "/a",
      name: "b",
    };
    const msg = buildErrorFeedbackMessage(
      makeResponse("something went wrong"),
      op,
    );
    expect(msg).toMatch(/^Create failed/);
  });

  it("prefixes newFolder with Create failed", () => {
    const op: FileOperationRequest = {
      kind: "newFolder",
      directory: "/a",
      name: "b",
    };
    const msg = buildErrorFeedbackMessage(
      makeResponse("something went wrong"),
      op,
    );
    expect(msg).toMatch(/^Create failed/);
  });

  it("falls back to the raw error message for unknown operation kinds", () => {
    const op = {
      kind: "unexpectedKind",
      sourcePath: "/a",
      targetDirectory: "/b",
    } as unknown as FileOperationRequest;
    const msg = buildErrorFeedbackMessage(makeResponse("disk full"), op);
    expect(msg).toBe("disk full");
  });

  it("falls back to a generic message when error is null", () => {
    const op: FileOperationRequest = {
      kind: "rename",
      path: "/a",
      newName: "b",
    };
    const response: FileOperationResponse = {
      success: false,
      operation: "rename",
      error: null,
      sourcePath: null,
      targetPath: null,
    };
    const msg = buildErrorFeedbackMessage(response, op);
    expect(msg).toMatch(/Rename failed/);
  });

  it("prefixes copy-specific failures with paste(copy) context", () => {
    const op: FileOperationRequest = {
      kind: "copy",
      sourcePath: "/a.txt",
      targetDirectory: "/docs",
    };
    const msg = buildErrorFeedbackMessage(makeResponse("disk full"), op);
    expect(msg).toMatch(/^Paste failed \(copy\)/);
  });

  it("prefixes cut-specific failures with paste(move) context", () => {
    const op: FileOperationRequest = {
      kind: "cut",
      sourcePath: "/a.txt",
      targetDirectory: "/docs",
    };
    const msg = buildErrorFeedbackMessage(makeResponse("device busy"), op);
    expect(msg).toMatch(/^Paste failed \(move\)/);
  });
});

describe("buildPasteSuccessMessage", () => {
  it("returns copied message when no conflict rename occurred", () => {
    const msg = buildPasteSuccessMessage(
      "copy",
      "/src/notes.txt",
      "/docs/notes.txt",
    );
    expect(msg).toBe("Copied notes.txt");
  });

  it("returns moved message when no conflict rename occurred", () => {
    const msg = buildPasteSuccessMessage(
      "cut",
      "C:\\src\\todo.txt",
      "C:\\docs\\todo.txt",
    );
    expect(msg).toBe("Moved todo.txt");
  });

  it("describes conflict resolution when target leaf changed", () => {
    const msg = buildPasteSuccessMessage(
      "copy",
      "/src/notes.txt",
      "/docs/notes (1).txt",
    );
    expect(msg).toMatch(/Copied notes\.txt as notes \(1\)\.txt/);
    expect(msg).toMatch(/conflict resolved/i);
  });
});
