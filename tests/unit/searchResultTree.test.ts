import { describe, expect, it } from "vitest";
import { buildSearchResultTree } from "../../src/mainview/utils/searchResultTree";
import type {
  SearchContentMatch,
  SearchNameMatch,
} from "../../src/types/tauri.types";

function nameMatch(overrides: Partial<SearchNameMatch>): SearchNameMatch {
  return {
    name: "file.txt",
    path: "/root/file.txt",
    isDirectory: false,
    size: 0,
    modified: 0,
    ...overrides,
  };
}

function contentMatch(overrides: Partial<SearchContentMatch>): SearchContentMatch {
  return {
    path: "/root/file.txt",
    name: "file.txt",
    lineNumber: 1,
    lineText: "hello",
    matchStart: 0,
    matchEnd: 5,
    ...overrides,
  };
}

describe("buildSearchResultTree (name mode)", () => {
  it("places a top-level file match directly under the root", () => {
    const tree = buildSearchResultTree(
      "/root",
      [nameMatch({ name: "apple.txt", path: "/root/apple.txt" })],
      [],
    );
    expect(tree).toHaveLength(1);
    expect(tree[0]).toMatchObject({ type: "file", name: "apple.txt" });
  });

  it("creates intermediate directory nodes that were not themselves matches", () => {
    const tree = buildSearchResultTree(
      "/root",
      [nameMatch({ name: "deep.txt", path: "/root/a/b/deep.txt" })],
      [],
    );
    expect(tree).toHaveLength(1);
    const a = tree[0];
    expect(a).toMatchObject({ type: "dir", name: "a", isMatch: false });
    if (a.type !== "dir") throw new Error("expected dir");
    expect(a.children).toHaveLength(1);
    const b = a.children[0];
    expect(b).toMatchObject({ type: "dir", name: "b", isMatch: false });
    if (b.type !== "dir") throw new Error("expected dir");
    expect(b.children).toEqual([
      expect.objectContaining({ type: "file", name: "deep.txt" }),
    ]);
  });

  it("marks a matched directory as isMatch even when nested files also match", () => {
    const tree = buildSearchResultTree(
      "/root",
      [
        nameMatch({ name: "a", path: "/root/a", isDirectory: true }),
        nameMatch({ name: "inside.txt", path: "/root/a/inside.txt" }),
      ],
      [],
    );
    expect(tree).toHaveLength(1);
    const a = tree[0];
    expect(a).toMatchObject({ type: "dir", name: "a", isMatch: true });
    if (a.type !== "dir") throw new Error("expected dir");
    expect(a.children).toEqual([
      expect.objectContaining({ type: "file", name: "inside.txt" }),
    ]);
  });

  it("sorts directories before files, alphabetically within each group", () => {
    const tree = buildSearchResultTree(
      "/root",
      [
        nameMatch({ name: "zebra.txt", path: "/root/zebra.txt" }),
        nameMatch({ name: "apple.txt", path: "/root/apple.txt" }),
        nameMatch({ name: "nested.txt", path: "/root/folder/nested.txt" }),
      ],
      [],
    );
    expect(tree.map((n) => n.name)).toEqual(["folder", "apple.txt", "zebra.txt"]);
  });
});

describe("buildSearchResultTree (content mode)", () => {
  it("groups multiple line matches under a single file node", () => {
    const tree = buildSearchResultTree(
      "/root",
      [],
      [
        contentMatch({ path: "/root/a/file.txt", lineNumber: 1 }),
        contentMatch({ path: "/root/a/file.txt", lineNumber: 5 }),
      ],
    );
    const dir = tree.find((n) => n.type === "dir");
    expect(dir).toBeDefined();
    if (!dir || dir.type !== "dir") throw new Error("expected dir");
    const file = dir.children[0];
    expect(file.type).toBe("file");
    if (file.type !== "file") throw new Error("expected file");
    expect(file.contentMatches).toHaveLength(2);
  });
});
