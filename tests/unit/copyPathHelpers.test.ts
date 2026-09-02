import { describe, expect, it } from "vitest";
import {
  buildCopyPathText,
  toRelativePath,
  type CopyPathEntry,
} from "../../src/mainview/utils/copyPathHelpers";

describe("toRelativePath", () => {
  it("strips the root prefix for a nested path", () => {
    expect(toRelativePath("/home/user/docs/notes.txt", "/home/user")).toBe(
      "docs/notes.txt",
    );
  });

  it("returns an empty string when path equals root", () => {
    expect(toRelativePath("/home/user", "/home/user")).toBe("");
  });

  it("handles a root with a trailing slash", () => {
    expect(toRelativePath("/home/user/docs/notes.txt", "/home/user/")).toBe(
      "docs/notes.txt",
    );
  });

  it("normalizes backslashes to forward slashes", () => {
    expect(toRelativePath("C:\\Users\\me\\notes.txt", "C:\\Users\\me")).toBe(
      "notes.txt",
    );
  });

  it("falls back to the full (normalized) path when not nested under root", () => {
    expect(toRelativePath("/var/log/app.log", "/home/user")).toBe(
      "/var/log/app.log",
    );
  });

  it("returns the path unchanged when root is empty", () => {
    expect(toRelativePath("/a/b.txt", "")).toBe("/a/b.txt");
  });
});

describe("buildCopyPathText", () => {
  const entries: CopyPathEntry[] = [
    { name: "notes.txt", path: "/home/user/docs/notes.txt" },
    { name: "photo.png", path: "/home/user/docs/photo.png" },
  ];

  it("builds absolute paths, one per line", () => {
    expect(buildCopyPathText(entries, "absolute", "/home/user")).toBe(
      "/home/user/docs/notes.txt\n/home/user/docs/photo.png",
    );
  });

  it("builds relative paths, one per line", () => {
    expect(buildCopyPathText(entries, "relative", "/home/user")).toBe(
      "docs/notes.txt\ndocs/photo.png",
    );
  });

  it("builds names only, one per line", () => {
    expect(buildCopyPathText(entries, "name", "/home/user")).toBe(
      "notes.txt\nphoto.png",
    );
  });

  it("handles a single entry without a trailing newline", () => {
    expect(buildCopyPathText([entries[0]], "name", "/home/user")).toBe(
      "notes.txt",
    );
  });

  it("handles an empty selection", () => {
    expect(buildCopyPathText([], "absolute", "/home/user")).toBe("");
  });
});
