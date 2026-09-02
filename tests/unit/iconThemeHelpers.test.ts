import { describe, expect, it } from "vitest";
import {
  compileFileIconTheme,
  resolveFileIconId,
  validateFileIconTheme,
  validateProductIconTheme,
  type FileIconThemeDocument,
} from "../../src/mainview/utils/iconThemeHelpers";

function compile(
  document: Partial<FileIconThemeDocument> & {
    iconDefinitions: FileIconThemeDocument["iconDefinitions"];
  },
) {
  const validation = validateFileIconTheme(document);
  expect(validation.errors).toEqual([]);
  return compileFileIconTheme(validation.document!);
}

/** Every id used below maps to a definition, so nothing is skipped by accident. */
const DEFINITIONS = Object.fromEntries(
  [
    "_file",
    "_ts",
    "_dts",
    "_pkg",
    "_scopedPkg",
    "_lang",
    "_folder",
    "_folderOpen",
    "_root",
    "_rootOpen",
    "_named",
    "_namedOpen",
    "_light",
    "_hc",
    "_scopedExt",
  ].map((id) => [id, { iconPath: `iconify://test:${id.slice(1)}` }]),
);

describe("file icon precedence", () => {
  it("falls back to the generic `file` icon", () => {
    const theme = compile({ iconDefinitions: DEFINITIONS, file: "_file" });
    expect(resolveFileIconId(theme, { name: "unknown.xyz" })).toBe("_file");
  });

  it("prefers an exact file name over an extension", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      file: "_file",
      fileExtensions: { json: "_ts" },
      fileNames: { "package.json": "_pkg" },
    });
    expect(resolveFileIconId(theme, { name: "package.json" })).toBe("_pkg");
  });

  it("prefers a parent-scoped file name over a bare one", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      fileNames: { "package.json": "_pkg", "sub/package.json": "_scopedPkg" },
    });
    expect(
      resolveFileIconId(theme, { name: "package.json", parentName: "sub" }),
    ).toBe("_scopedPkg");
    expect(
      resolveFileIconId(theme, { name: "package.json", parentName: "other" }),
    ).toBe("_pkg");
  });

  it("prefers the longest extension suffix", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      fileExtensions: { ts: "_ts", "d.ts": "_dts" },
    });
    expect(resolveFileIconId(theme, { name: "global.d.ts" })).toBe("_dts");
    expect(resolveFileIconId(theme, { name: "main.ts" })).toBe("_ts");
  });

  it("prefers a parent-scoped extension over a bare one", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      fileExtensions: { ts: "_ts", "tests/ts": "_scopedExt" },
    });
    expect(
      resolveFileIconId(theme, { name: "a.ts", parentName: "tests" }),
    ).toBe("_scopedExt");
  });

  it("uses languageIds only after extensions miss", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      file: "_file",
      languageIds: { rust: "_lang" },
    });
    // No `fileExtensions` rule for `rs`, so the language table resolves it.
    expect(resolveFileIconId(theme, { name: "main.rs" })).toBe("_lang");

    const withExtension = compile({
      iconDefinitions: DEFINITIONS,
      fileExtensions: { rs: "_ts" },
      languageIds: { rust: "_lang" },
    });
    expect(resolveFileIconId(withExtension, { name: "main.rs" })).toBe("_ts");
  });

  it("honours an explicit languageId over the name lookup", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      languageIds: { markdown: "_lang" },
    });
    expect(
      resolveFileIconId(theme, { name: "notes.unknown", languageId: "markdown" }),
    ).toBe("_lang");
  });

  it("matches association keys case-insensitively", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      fileNames: { "README.md": "_pkg" },
      fileExtensions: { TS: "_ts" },
    });
    expect(resolveFileIconId(theme, { name: "readme.MD" })).toBe("_pkg");
    expect(resolveFileIconId(theme, { name: "Main.Ts" })).toBe("_ts");
  });

  it("skips associations pointing at a missing definition", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      file: "_file",
      fileNames: { "package.json": "_doesNotExist" },
    });
    // VS Code emits no CSS for a dangling rule, so resolution continues.
    expect(resolveFileIconId(theme, { name: "package.json" })).toBe("_file");
  });

  it("returns null when the theme has no icon at all", () => {
    const theme = compile({ iconDefinitions: DEFINITIONS });
    expect(resolveFileIconId(theme, { name: "anything.txt" })).toBeNull();
  });
});

describe("folder icon precedence", () => {
  const theme = compile({
    iconDefinitions: DEFINITIONS,
    folder: "_folder",
    folderExpanded: "_folderOpen",
    rootFolder: "_root",
    rootFolderExpanded: "_rootOpen",
    folderNames: { src: "_named" },
    folderNamesExpanded: { src: "_namedOpen" },
  });

  it("uses the collapsed folder icon by default", () => {
    expect(resolveFileIconId(theme, { name: "misc", isDirectory: true })).toBe(
      "_folder",
    );
  });

  it("uses the expanded icon when open", () => {
    expect(
      resolveFileIconId(theme, {
        name: "misc",
        isDirectory: true,
        isExpanded: true,
      }),
    ).toBe("_folderOpen");
  });

  it("prefers named folders over the generic icon", () => {
    expect(resolveFileIconId(theme, { name: "src", isDirectory: true })).toBe(
      "_named",
    );
    expect(
      resolveFileIconId(theme, {
        name: "src",
        isDirectory: true,
        isExpanded: true,
      }),
    ).toBe("_namedOpen");
  });

  it("prefers root icons for the workspace root", () => {
    expect(
      resolveFileIconId(theme, { name: "repo", isDirectory: true, isRoot: true }),
    ).toBe("_root");
    expect(
      resolveFileIconId(theme, {
        name: "repo",
        isDirectory: true,
        isRoot: true,
        isExpanded: true,
      }),
    ).toBe("_rootOpen");
  });

  it("falls back from root to plain folder icons when root icons are absent", () => {
    const noRoot = compile({
      iconDefinitions: DEFINITIONS,
      folder: "_folder",
    });
    expect(
      resolveFileIconId(noRoot, { name: "repo", isDirectory: true, isRoot: true }),
    ).toBe("_folder");
  });
});

describe("variant layers", () => {
  const theme = compile({
    iconDefinitions: DEFINITIONS,
    file: "_file",
    fileExtensions: { ts: "_ts" },
    fileNames: { "readme.md": "_pkg" },
    light: { fileNames: { "readme.md": "_light" } },
    highContrast: { file: "_hc" },
  });

  it("applies the light override", () => {
    expect(resolveFileIconId(theme, { name: "readme.md" }, "light")).toBe(
      "_light",
    );
  });

  it("falls back per level rather than all-or-nothing", () => {
    // `light` overrides only fileNames; base fileExtensions must still apply.
    expect(resolveFileIconId(theme, { name: "main.ts" }, "light")).toBe("_ts");
  });

  it("ignores override layers for the dark variant", () => {
    expect(resolveFileIconId(theme, { name: "readme.md" }, "dark")).toBe("_pkg");
  });

  it("applies the highContrast override", () => {
    expect(resolveFileIconId(theme, { name: "x.unknown" }, "highContrast")).toBe(
      "_hc",
    );
  });
});

describe("validateFileIconTheme", () => {
  it("rejects non-objects", () => {
    expect(validateFileIconTheme(null).valid).toBe(false);
    expect(validateFileIconTheme("theme").valid).toBe(false);
  });

  it("rejects a theme with no usable icons", () => {
    const result = validateFileIconTheme({ iconDefinitions: {} });
    expect(result.valid).toBe(false);
    expect(result.document).toBeNull();
  });

  it("warns on malformed association blocks instead of failing", () => {
    const result = validateFileIconTheme({
      iconDefinitions: DEFINITIONS,
      fileNames: "nope",
      light: 5,
    });
    expect(result.valid).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("carries hidesExplorerArrows through compilation", () => {
    const theme = compile({
      iconDefinitions: DEFINITIONS,
      hidesExplorerArrows: true,
    });
    expect(theme.hidesExplorerArrows).toBe(true);
  });
});

describe("validateProductIconTheme", () => {
  it("rejects glyph definitions with no declared fonts", () => {
    const result = validateProductIconTheme({
      iconDefinitions: { search: { fontCharacter: "\\E001" } },
    });
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("fonts");
  });

  it("accepts iconPath definitions without fonts", () => {
    const result = validateProductIconTheme({
      iconDefinitions: { search: { iconPath: "iconify://codicon:search" } },
    });
    expect(result.valid).toBe(true);
  });

  it("drops ids squatting Tycho's reserved namespace", () => {
    const result = validateProductIconTheme({
      iconDefinitions: {
        search: { iconPath: "iconify://codicon:search" },
        "tycho.not-a-real-icon": { iconPath: "iconify://codicon:x" },
      },
    });
    expect(result.valid).toBe(true);
    expect(Object.keys(result.document!.iconDefinitions)).toEqual(["search"]);
    expect(result.warnings.join(" ")).toContain("tycho.not-a-real-icon");
  });
});
