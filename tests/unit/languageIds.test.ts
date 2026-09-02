import { describe, expect, it } from "vitest";
import {
  fileExtensionCandidates,
  getLanguageId,
} from "../../src/mainview/utils/languageIds";

describe("fileExtensionCandidates", () => {
  it("returns suffixes longest first so specific rules can outrank generic ones", () => {
    expect(fileExtensionCandidates("lib.d.ts")).toEqual(["d.ts", "ts"]);
    expect(fileExtensionCandidates("app.component.spec.ts")).toEqual([
      "component.spec.ts",
      "spec.ts",
      "ts",
    ]);
  });

  it("lowercases so association lookups are case-insensitive", () => {
    expect(fileExtensionCandidates("README.MD")).toEqual(["md"]);
  });

  it("returns nothing for names with no dot", () => {
    expect(fileExtensionCandidates("Makefile")).toEqual([]);
  });

  it("treats a dotfile's only segment as an extension, as VS Code does", () => {
    expect(fileExtensionCandidates(".gitignore")).toEqual(["gitignore"]);
  });
});

describe("getLanguageId", () => {
  it("maps common extensions", () => {
    expect(getLanguageId("main.rs")).toBe("rust");
    expect(getLanguageId("index.tsx")).toBe("typescriptreact");
    expect(getLanguageId("styles.css")).toBe("css");
  });

  it("prefers the longest extension match", () => {
    expect(getLanguageId("global.d.ts")).toBe("typescript");
  });

  it("matches whole names ahead of extensions", () => {
    expect(getLanguageId("Dockerfile")).toBe("dockerfile");
    expect(getLanguageId("Makefile")).toBe("makefile");
    expect(getLanguageId("cargo.lock")).toBe("toml");
  });

  it("falls back to the leading segment for suffixed whole names", () => {
    // `Dockerfile.dev` reads as Docker in every editor.
    expect(getLanguageId("Dockerfile.dev")).toBe("dockerfile");
  });

  it("is case-insensitive", () => {
    expect(getLanguageId("MAIN.RS")).toBe("rust");
    expect(getLanguageId("dockerfile")).toBe("dockerfile");
  });

  it("returns null when nothing is known", () => {
    expect(getLanguageId("archive.zzz")).toBeNull();
    expect(getLanguageId("")).toBeNull();
  });
});
