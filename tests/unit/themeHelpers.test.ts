import { describe, expect, it } from "vitest";
import {
  MATTE_BLACK_THEME,
  DENSE_POWER_USER_THEME,
  TYCHO_LIGHT_THEME,
} from "../../src/mainview/utils/builtinThemes";
import {
  blendColors,
  classifyAppearance,
  contrastRatio,
  deriveSemanticColors,
  normalizeHexColor,
  resolveTheme,
  validateThemeDefinition,
} from "../../src/mainview/utils/themeHelpers";

describe("theme color helpers", () => {
  it("normalizes strict six/eight-digit hex colors", () => {
    expect(normalizeHexColor(" #ABCDEF ")).toBe("#abcdef");
    expect(normalizeHexColor("#abcdef80")).toBe("#abcdef80");
    expect(normalizeHexColor("#fff")).toBeNull();
    expect(normalizeHexColor("rgb(0,0,0)")).toBeNull();
  });

  it("blends deterministically and classifies light/dark palettes", () => {
    expect(blendColors("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(classifyAppearance("#121212")).toBe("dark");
    expect(classifyAppearance("#f2f4f7")).toBe("light");
  });

  it("ships readable built-in foreground/background pairs", () => {
    for (const theme of [
      DENSE_POWER_USER_THEME,
      TYCHO_LIGHT_THEME,
      MATTE_BLACK_THEME,
    ]) {
      const resolved = resolveTheme(theme, DENSE_POWER_USER_THEME);
      expect(
        contrastRatio(resolved.colors.text, resolved.colors.surface),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("derives a complete palette from a partial data-only theme", () => {
    const fallback =
      DENSE_POWER_USER_THEME.colors as typeof DENSE_POWER_USER_THEME.colors & {
        appBackground: string;
      };
    const result = deriveSemanticColors(
      { appBackground: "#101010", text: "#f0f0f0", accent: "#ff9900" },
      fallback as never,
    );
    expect(result.surfacePanel).toMatch(/^#[0-9a-f]{6}$/);
    expect(result.accentMuted).toMatch(/^#[0-9a-f]{6}$/);
    expect(result.terminalAnsiBrightWhite).toBeTruthy();
  });
});

describe("theme definition validation", () => {
  it("accepts the supported declarative contract", () => {
    const result = validateThemeDefinition({
      schemaVersion: 1,
      id: "custom-dark",
      name: "Custom Dark",
      appearance: "dark",
      colors: { appBackground: "#111111", accent: "#abcdef" },
      style: { radiusPreset: "rounded" },
    });
    expect(result.valid).toBe(true);
    expect(result.definition?.colors.accent).toBe("#abcdef");
  });

  it("rejects executable/unknown fields and unsupported color tokens", () => {
    const result = validateThemeDefinition({
      schemaVersion: 1,
      id: "unsafe",
      name: "Unsafe",
      appearance: "dark",
      colors: {
        accent: "#abcdef",
        backgroundImage: "url(https://example.com)",
      },
      css: "body { display: none }",
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Unsupported theme field: css");
    expect(result.errors).toContain("Unsupported color token: backgroundImage");
  });

  it("rejects malformed IDs, versions, colors, and style fields", () => {
    const result = validateThemeDefinition({
      schemaVersion: 2,
      id: "../escape",
      name: "Bad",
      appearance: "night",
      colors: { accent: "orange" },
      style: { script: "run()" },
    });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(5);
  });
});
