import { describe, it, expect } from "vitest";
import { createFileIconResolver } from "../src/addons/createTreeIcons";
import type { TreeNode } from "../src/core/types";

type TestData = {
  name?: string;
  path?: string;
  isDirectory?: boolean;
};

function fileNode(id: string, name: string): TreeNode<TestData> {
  return {
    id,
    data: { name },
    isLeaf: true,
  };
}

function dirNode(
  id: string,
  {
    isDirectory = true,
    childrenLoaded = true,
    children,
  }: {
    isDirectory?: boolean;
    childrenLoaded?: boolean;
    children?: TreeNode<TestData>[];
  } = {},
): TreeNode<TestData> {
  return {
    id,
    data: { name: id, isDirectory },
    childrenLoaded,
    children,
  };
}

describe("createFileIconResolver", () => {
  it("maps known TypeScript extensions", () => {
    const resolve = createFileIconResolver<TestData>();
    const icon = resolve(fileNode("f1", "index.ts"), {
      expanded: false,
      selected: false,
    });

    expect(icon).toEqual({ type: "emoji", value: "🔷" });
  });

  it("maps file extensions from a path field", () => {
    const resolve = createFileIconResolver<TestData>();
    const node: TreeNode<TestData> = {
      id: "f2",
      data: { path: "/home/richard/notes/readme.md" },
      isLeaf: true,
    };

    const icon = resolve(node, { expanded: false, selected: false });
    expect(icon).toEqual({ type: "emoji", value: "📝" });
  });

  it("uses custom extension overrides (case-insensitive, dot optional)", () => {
    const resolve = createFileIconResolver<TestData>({
      custom: {
        TS: { type: "emoji", value: "🧪" },
      },
    });

    const icon = resolve(fileNode("f3", "feature.ts"), {
      expanded: false,
      selected: false,
    });

    expect(icon).toEqual({ type: "emoji", value: "🧪" });
  });

  it("returns unknown file icon for unmapped extensions", () => {
    const resolve = createFileIconResolver<TestData>();
    const icon = resolve(fileNode("f4", "archive.xyz"), {
      expanded: false,
      selected: false,
    });

    expect(icon).toEqual({ type: "emoji", value: "📄" });
  });

  it("supports overriding the unknown file icon", () => {
    const resolve = createFileIconResolver<TestData>({
      unknownFile: { type: "emoji", value: "❓" },
    });

    const icon = resolve(fileNode("f5", "archive.xyz"), {
      expanded: false,
      selected: false,
    });

    expect(icon).toEqual({ type: "emoji", value: "❓" });
  });

  it("returns loading folder icon when childrenLoaded is false", () => {
    const resolve = createFileIconResolver<TestData>();
    const icon = resolve(
      dirNode("d1", {
        childrenLoaded: false,
      }),
      { expanded: false, selected: false },
    );

    expect(icon).toEqual({ type: "emoji", value: "⏳" });
  });

  it("returns open or closed folder icons based on expanded state", () => {
    const resolve = createFileIconResolver<TestData>();
    const node = dirNode("d2", {
      childrenLoaded: true,
      children: [fileNode("f6", "file.txt")],
    });

    expect(resolve(node, { expanded: true, selected: false })).toEqual({
      type: "emoji",
      value: "📂",
    });

    expect(resolve(node, { expanded: false, selected: false })).toEqual({
      type: "emoji",
      value: "📁",
    });
  });

  it("returns empty folder icon for directories without loaded children", () => {
    const resolve = createFileIconResolver<TestData>({
      folderIcons: {
        empty: { type: "emoji", value: "🗂️" },
      },
    });

    const icon = resolve(
      dirNode("d3", {
        childrenLoaded: true,
        children: [],
      }),
      { expanded: false, selected: false },
    );

    expect(icon).toEqual({ type: "emoji", value: "🗂️" });
  });
});
