import { describe, expect, it } from "vitest";
import {
  convertVsCodeColorTheme,
  normalizeVsCodeColor,
  slugifyThemeId,
} from "../../src/mainview/utils/vscodeThemeAdapter";

describe("normalizeVsCodeColor", () => {
  it("passes through 6- and 8-digit hex", () => {
    expect(normalizeVsCodeColor("#1E1E2E")).toBe("#1e1e2e");
    expect(normalizeVsCodeColor("#585b7040")).toBe("#585b7040");
  });

  it("expands 3- and 4-digit shorthand", () => {
    expect(normalizeVsCodeColor("#abc")).toBe("#aabbcc");
    expect(normalizeVsCodeColor("#abcd")).toBe("#aabbccdd");
  });

  it("rejects named colors, rgba, and non-strings", () => {
    expect(normalizeVsCodeColor("red")).toBeNull();
    expect(normalizeVsCodeColor("rgba(0,0,0,0.5)")).toBeNull();
    expect(normalizeVsCodeColor("transparent")).toBeNull();
    expect(normalizeVsCodeColor(123)).toBeNull();
    expect(normalizeVsCodeColor(undefined)).toBeNull();
  });
});

describe("slugifyThemeId", () => {
  it("lowercases and replaces illegal runs with single hyphens", () => {
    expect(slugifyThemeId("Catppuccin Mocha")).toBe("catppuccin-mocha");
    expect(slugifyThemeId("catppuccin-vsc.Catppuccin Mocha")).toBe(
      "catppuccin-vsc-catppuccin-mocha",
    );
  });

  it("trims leading/trailing hyphens and falls back when empty", () => {
    expect(slugifyThemeId("  --Foo--  ")).toBe("foo");
    expect(slugifyThemeId("***")).toBe("extension-theme");
  });
});

describe("convertVsCodeColorTheme", () => {
  const raw = {
    name: "Catppuccin Mocha",
    type: "dark",
    colors: {
      "editor.background": "#1e1e2e",
      foreground: "#cdd6f4",
      focusBorder: "#89b4fa",
      "statusBar.background": "#181825",
      "terminal.ansiRed": "#f38ba8",
      "editor.selectionBackground": "#585b7040",
    },
  };

  it("maps workbench keys onto semantic tokens", () => {
    const definition = convertVsCodeColorTheme(raw, {
      id: "catppuccin-vsc-Catppuccin Mocha",
      name: "Catppuccin Mocha",
      uiTheme: "vs-dark",
    });
    expect(definition).not.toBeNull();
    expect(definition?.id).toBe("catppuccin-vsc-catppuccin-mocha");
    expect(definition?.name).toBe("Catppuccin Mocha");
    expect(definition?.appearance).toBe("dark");
    expect(definition?.colors.appBackground).toBe("#1e1e2e");
    expect(definition?.colors.text).toBe("#cdd6f4");
    expect(definition?.colors.accent).toBe("#89b4fa");
    expect(definition?.colors.statusBackground).toBe("#181825");
    expect(definition?.colors.terminalAnsiRed).toBe("#f38ba8");
    expect(definition?.colors.selectionBackground).toBe("#585b7040");
  });

  it("infers light appearance from type", () => {
    const definition = convertVsCodeColorTheme(
      { type: "light", colors: { "editor.background": "#ffffff" } },
      { id: "x", name: "Light" },
    );
    expect(definition?.appearance).toBe("light");
  });

  it("infers appearance from uiTheme when type is absent", () => {
    const definition = convertVsCodeColorTheme(
      { colors: { "editor.background": "#ffffff" } },
      { id: "x", name: "Light", uiTheme: "vs" },
    );
    expect(definition?.appearance).toBe("light");
  });

  it("returns null for documents without a usable colors map", () => {
    expect(convertVsCodeColorTheme({ colors: {} }, { id: "x", name: "X" })).toBeNull();
    expect(
      convertVsCodeColorTheme({ colors: { "editor.background": "red" } }, {
        id: "x",
        name: "X",
      }),
    ).toBeNull();
    expect(convertVsCodeColorTheme(null, { id: "x", name: "X" })).toBeNull();
    expect(convertVsCodeColorTheme([], { id: "x", name: "X" })).toBeNull();
  });

  it("falls back to meta name when document has no name", () => {
    const definition = convertVsCodeColorTheme(
      { colors: { "editor.background": "#1e1e2e" } },
      { id: "x", name: "Fallback Name" },
    );
    expect(definition?.name).toBe("Fallback Name");
  });
});
