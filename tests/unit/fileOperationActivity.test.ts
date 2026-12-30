import { describe, expect, it } from "vitest";
import {
  describeFileOperations,
  fileOperationActivity,
  fileOperationActivityKind,
} from "../../src/mainview/state/fileOperationActivity";

describe("file operation activity", () => {
  it("maps operation requests to the verb the status bar shows", () => {
    expect(fileOperationActivityKind({ kind: "cut", sourcePath: "/a", targetDirectory: "/b" })).toBe(
      "move",
    );
    expect(fileOperationActivityKind({ kind: "permanentDelete", path: "/a" })).toBe("delete");
    expect(fileOperationActivityKind({ kind: "newFolder", directory: "/a", name: "x" })).toBe(
      "create",
    );
    expect(
      fileOperationActivityKind({ kind: "compressToZip", sourcePaths: ["/a"], destinationDirectory: "/" }),
    ).toBe("compress");
    expect(fileOperationActivityKind({ kind: "extractToFolder", archivePath: "/a.zip" })).toBe(
      "extract",
    );
  });

  it("describes idle, single, and concurrent operations", () => {
    expect(describeFileOperations([])).toBe("No file operations");
    expect(describeFileOperations(["copy"])).toBe("Copying…");
    expect(describeFileOperations(["copy", "delete"])).toBe("2 file operations…");
  });

  it("tracks work while it runs, including when it fails", async () => {
    let finish!: () => void;
    const pending = fileOperationActivity.track(
      "copy",
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    expect(fileOperationActivity.running()).toEqual(["copy"]);
    finish();
    await pending;
    expect(fileOperationActivity.running()).toEqual([]);

    await expect(
      fileOperationActivity.track("delete", () => Promise.reject(new Error("denied"))),
    ).rejects.toThrow("denied");
    expect(fileOperationActivity.running()).toEqual([]);
  });
});
