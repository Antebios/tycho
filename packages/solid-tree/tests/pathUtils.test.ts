import { describe, it, expect } from "vitest";
import {
  normalizePath,
  getBasename,
  getDirname,
  getExtension,
  joinPaths,
  isHiddenName,
  detectPlatform,
  nativeSort,
} from "../src/core/pathUtils";

// ---------------------------------------------------------------------------
// normalizePath
// ---------------------------------------------------------------------------

describe("normalizePath", () => {
  it("converts backslashes to forward-slashes", () => {
    expect(normalizePath("C:\\Users\\Alice")).toBe("C:/Users/Alice");
  });

  it("is a no-op for unix paths", () => {
    expect(normalizePath("/home/alice")).toBe("/home/alice");
  });

  it("handles mixed separators", () => {
    expect(normalizePath("C:/Users\\Alice/docs")).toBe("C:/Users/Alice/docs");
  });

  it("handles empty string", () => {
    expect(normalizePath("")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// getBasename
// ---------------------------------------------------------------------------

describe("getBasename", () => {
  it("returns last segment of a unix path", () => {
    expect(getBasename("/home/alice/Documents")).toBe("Documents");
  });

  it("returns last segment of a Windows path", () => {
    expect(getBasename("C:\\Users\\Alice\\Desktop")).toBe("Desktop");
  });

  it("returns dotfile names correctly", () => {
    expect(getBasename("/home/alice/.bashrc")).toBe(".bashrc");
  });

  it("strips trailing slashes before extracting", () => {
    expect(getBasename("/home/alice/Downloads/")).toBe("Downloads");
  });

  it("returns filename if no directory", () => {
    expect(getBasename("filename.ts")).toBe("filename.ts");
  });

  it("handles root slash", () => {
    expect(getBasename("/")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// getDirname
// ---------------------------------------------------------------------------

describe("getDirname", () => {
  it("returns parent directory for unix path", () => {
    expect(getDirname("/home/alice/file.txt")).toBe("/home/alice");
  });

  it("returns parent for Windows path", () => {
    expect(getDirname("C:/Users/Alice/file.txt")).toBe("C:/Users/Alice");
  });

  it('returns "." for bare filename', () => {
    expect(getDirname("file.ts")).toBe(".");
  });

  it('returns "/" for root-level file', () => {
    expect(getDirname("/file.txt")).toBe("/");
  });

  it("returns parent when path ends with slash", () => {
    expect(getDirname("/home/alice/")).toBe("/home");
  });
});

// ---------------------------------------------------------------------------
// getExtension
// ---------------------------------------------------------------------------

describe("getExtension", () => {
  it("returns lowercase extension without dot", () => {
    expect(getExtension("index.ts")).toBe("ts");
    expect(getExtension("image.PNG")).toBe("png");
  });

  it("returns last extension for multi-dot filenames", () => {
    expect(getExtension("archive.tar.gz")).toBe("gz");
  });

  it('returns "" for dotfiles (no extension)', () => {
    expect(getExtension(".gitignore")).toBe("");
    expect(getExtension(".env")).toBe("");
  });

  it('returns "" for files with no extension', () => {
    expect(getExtension("Makefile")).toBe("");
    expect(getExtension("README")).toBe("");
  });

  it("handles full paths", () => {
    expect(getExtension("/home/alice/script.sh")).toBe("sh");
  });
});

// ---------------------------------------------------------------------------
// joinPaths
// ---------------------------------------------------------------------------

describe("joinPaths", () => {
  it("joins segments with forward slash", () => {
    expect(joinPaths("C:/Users", "Alice", "docs")).toBe("C:/Users/Alice/docs");
  });

  it("normalizes Windows separators in segments", () => {
    expect(joinPaths("C:\\Users", "Alice")).toBe("C:/Users/Alice");
  });

  it("collapses double slashes", () => {
    expect(joinPaths("/home/", "/alice")).toBe("/home/alice");
  });

  it("returns empty string for no segments", () => {
    expect(joinPaths()).toBe("");
  });

  it("handles single segment", () => {
    expect(joinPaths("/home/alice")).toBe("/home/alice");
  });
});

// ---------------------------------------------------------------------------
// isHiddenName
// ---------------------------------------------------------------------------

describe("isHiddenName", () => {
  it("detects dotfiles on unix", () => {
    expect(isHiddenName(".env", "unix")).toBe(true);
    expect(isHiddenName(".gitignore", "unix")).toBe(true);
  });

  it('does not treat "." or ".." as hidden', () => {
    expect(isHiddenName(".", "unix")).toBe(false);
    expect(isHiddenName("..", "unix")).toBe(false);
  });

  it("does not treat regular names as hidden on unix", () => {
    expect(isHiddenName("node_modules", "unix")).toBe(false);
  });

  it("always returns false on windows (name-based detection not applicable)", () => {
    expect(isHiddenName(".env", "windows")).toBe(false);
    expect(isHiddenName("Desktop.ini", "windows")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// detectPlatform
// ---------------------------------------------------------------------------

describe("detectPlatform", () => {
  it("detects Windows drive letter paths", () => {
    expect(detectPlatform("C:\\Users\\Alice")).toBe("windows");
    expect(detectPlatform("C:/Users/Alice")).toBe("windows");
    expect(detectPlatform("D:/data")).toBe("windows");
  });

  it("detects UNC paths as Windows", () => {
    expect(detectPlatform("\\\\server\\share")).toBe("windows");
  });

  it("detects unix absolute paths", () => {
    expect(detectPlatform("/home/alice")).toBe("unix");
    expect(detectPlatform("/Users/alice")).toBe("unix");
  });

  it("defaults to unix for relative paths", () => {
    expect(detectPlatform("relative/path")).toBe("unix");
  });
});

// ---------------------------------------------------------------------------
// nativeSort
// ---------------------------------------------------------------------------

describe("nativeSort", () => {
  it("sorts case-sensitively on unix", () => {
    const list = ["banana", "Apple", "cherry"];
    const sorted = [...list].sort((a, b) => nativeSort(a, b, "unix"));
    // Uppercase 'A' has a lower char code than lowercase 'b' in byte order
    expect(sorted[0]).toBe("Apple");
  });

  it("sorts case-insensitively on windows", () => {
    const list = ["banana", "Apple", "cherry"];
    const sorted = [...list].sort((a, b) => nativeSort(a, b, "windows"));
    expect(sorted[0]).toBe("Apple");
    expect(sorted[1]).toBe("banana");
    expect(sorted[2]).toBe("cherry");
  });

  it("returns 0 for equal strings", () => {
    expect(nativeSort("same", "same", "unix")).toBe(0);
    expect(nativeSort("same", "same", "windows")).toBe(0);
  });
});
