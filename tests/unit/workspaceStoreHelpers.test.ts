import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspaceSnapshot,
  normalizeWorkspaceSnapshot,
  WORKSPACE_STATE_VERSION,
} from "../../src/mainview/utils/workspaceStoreHelpers";

describe("createDefaultWorkspaceSnapshot", () => {
  it("returns the expected empty workspace snapshot", () => {
    expect(createDefaultWorkspaceSnapshot()).toEqual({
      version: WORKSPACE_STATE_VERSION,
      openPaths: [],
      activePath: null,
      selectedPath: null,
    });
  });
});

describe("normalizeWorkspaceSnapshot", () => {
  it("falls back to defaults for invalid input", () => {
    expect(normalizeWorkspaceSnapshot(null)).toEqual(
      createDefaultWorkspaceSnapshot(),
    );
  });

  it("trims and de-duplicates open paths", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: [" /docs ", "/docs", "", " /src "],
      activePath: "/src",
      selectedPath: "/docs",
    });

    expect(snapshot.openPaths).toEqual(["/docs", "/src"]);
    expect(snapshot.activePath).toBe("/src");
    expect(snapshot.selectedPath).toBe("/docs");
  });

  it("falls back active path to the first open path when missing or invalid", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: ["/docs", "/src"],
      activePath: "/missing",
      selectedPath: null,
    });

    expect(snapshot.activePath).toBe("/docs");
    expect(snapshot.selectedPath).toBe("/docs");
  });

  it("falls back selected path to the active path", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "   ",
    });

    expect(snapshot.selectedPath).toBe("/docs");
  });

  it("preserves an explicit version when present", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      version: 7,
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "/docs",
    });

    expect(snapshot.version).toBe(7);
  });
});
