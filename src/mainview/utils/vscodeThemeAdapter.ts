import {
  THEME_SCHEMA_VERSION,
  type SemanticColorTokens,
  type ThemeAppearance,
  type ThemeDefinition,
} from "./themeHelpers";

/**
 * Raw shape of a VS Code color theme JSON document. Only the fields Tycho
 * understands are typed; everything else (`tokenColors`, `semanticHighlighting`,
 * `include`, …) is ignored on a best-effort basis.
 */
export interface VsCodeColorThemeDocument {
  name?: unknown;
  type?: unknown;
  colors?: unknown;
  [key: string]: unknown;
}

export interface VsCodeThemeMeta {
  /** Tycho theme id; will be slugified. */
  id: string;
  /** Human-readable name shown in the theme picker. */
  name: string;
  /** `uiTheme` from the extension contribution (e.g. `vs-dark`, `vs`). */
  uiTheme?: string;
}

const HEX_SHORTHAND_3 = /^#[0-9a-f]{3}$/i;
const HEX_SHORTHAND_4 = /^#[0-9a-f]{4}$/i;
const HEX_FULL = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
const SLUG_ILLEGAL = /[^a-z0-9]+/g;

/**
 * Normalise a VS Code color string into a Tycho-acceptable `#RRGGBB(AA)` hex,
 * expanding 3- and 4-digit shorthand. Returns `null` for named colors,
 * `rgba(...)`, transparent, or otherwise unsupported values so the caller can
 * simply skip them and let `deriveSemanticColors` fill the gap.
 */
export function normalizeVsCodeColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const color = value.trim().toLowerCase();
  if (HEX_FULL.test(color)) return color;
  if (HEX_SHORTHAND_3.test(color)) {
    const [, r, g, b] = color;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (HEX_SHORTHAND_4.test(color)) {
    const [, r, g, b, a] = color;
    return `#${r}${r}${g}${g}${b}${b}${a}${a}`;
  }
  return null;
}

/** Slugify an arbitrary id into the `^[a-z0-9]+(-[a-z0-9]+)*$` shape Tycho requires. */
export function slugifyThemeId(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(SLUG_ILLEGAL, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? slug : "extension-theme";
}

function determineAppearance(
  type: unknown,
  uiTheme: string | undefined,
): ThemeAppearance {
  if (type === "light" || type === "hcLight") return "light";
  if (type === "dark" || type === "hc") return "dark";
  if (uiTheme === "vs" || uiTheme === "hc-light") return "light";
  return "dark";
}

/**
 * Fallback chains mapping Tycho semantic tokens to VS Code workbench color keys.
 * The first key that resolves to a valid hex wins; unmatched tokens are left for
 * `deriveSemanticColors` to synthesise from the anchor colors.
 */
const TOKEN_SOURCES: Partial<Record<keyof SemanticColorTokens, string[]>> = {
  appBackground: ["editor.background"],
  surface: [
    "sideBar.background",
    "editorGroupHeader.tabsBackground",
    "editor.background",
  ],
  surfaceMenu: ["menu.background", "dropdown.background", "quickInput.background"],
  surfacePanel: ["panel.background", "editorGroupHeader.tabsBackground"],
  surfaceElevated: ["editorWidget.background", "quickInput.background"],
  surfaceInput: ["input.background", "dropdown.background"],
  surfaceHover: ["list.hoverBackground", "toolbar.hoverBackground"],
  surfaceSelected: [
    "list.activeSelectionBackground",
    "list.inactiveSelectionBackground",
  ],
  border: ["panel.border", "editorGroup.border", "contrastBorder"],
  borderSubtle: ["input.border", "widget.border", "editorWidget.border"],
  text: ["foreground", "editor.foreground"],
  textMuted: ["descriptionForeground", "input.placeholderForeground"],
  textFaint: ["disabledForeground", "descriptionForeground"],
  accent: ["focusBorder", "button.background", "textLink.foreground"],
  accentHover: ["button.hoverBackground"],
  accentMuted: ["badge.background", "button.background"],
  selectionBackground: [
    "editor.selectionBackground",
    "list.activeSelectionBackground",
  ],
  selectionForeground: ["list.activeSelectionForeground", "foreground"],
  focus: ["focusBorder"],
  success: [
    "gitDecoration.addedResourceForeground",
    "terminal.ansiGreen",
    "charts.green",
  ],
  warning: [
    "editorWarning.foreground",
    "list.warningForeground",
    "terminal.ansiYellow",
  ],
  error: [
    "editorError.foreground",
    "errorForeground",
    "list.errorForeground",
    "terminal.ansiRed",
  ],
  info: ["editorInfo.foreground", "terminal.ansiBlue"],
  statusBackground: ["statusBar.background"],
  statusBorder: ["statusBar.border"],
  statusForeground: ["statusBar.foreground"],
  shadow: ["widget.shadow", "scrollbar.shadow"],
  terminalBackground: ["terminal.background", "panel.background", "editor.background"],
  terminalForeground: ["terminal.foreground", "foreground"],
  terminalCursor: ["terminalCursor.foreground", "editorCursor.foreground", "foreground"],
  terminalSelection: [
    "terminal.selectionBackground",
    "editor.selectionBackground",
  ],
  terminalAnsiBlack: ["terminal.ansiBlack"],
  terminalAnsiRed: ["terminal.ansiRed"],
  terminalAnsiGreen: ["terminal.ansiGreen"],
  terminalAnsiYellow: ["terminal.ansiYellow"],
  terminalAnsiBlue: ["terminal.ansiBlue"],
  terminalAnsiMagenta: ["terminal.ansiMagenta"],
  terminalAnsiCyan: ["terminal.ansiCyan"],
  terminalAnsiWhite: ["terminal.ansiWhite"],
  terminalAnsiBrightBlack: ["terminal.ansiBrightBlack"],
  terminalAnsiBrightRed: ["terminal.ansiBrightRed"],
  terminalAnsiBrightGreen: ["terminal.ansiBrightGreen"],
  terminalAnsiBrightYellow: ["terminal.ansiBrightYellow"],
  terminalAnsiBrightBlue: ["terminal.ansiBrightBlue"],
  terminalAnsiBrightMagenta: ["terminal.ansiBrightMagenta"],
  terminalAnsiBrightCyan: ["terminal.ansiBrightCyan"],
  terminalAnsiBrightWhite: ["terminal.ansiBrightWhite"],
};

/**
 * Convert a parsed VS Code color theme document into a Tycho `ThemeDefinition`.
 *
 * Returns `null` when the document is not a usable color theme (missing/empty
 * `colors` map). Only a partial set of Tokens is emitted; the appearance store's
 * `resolveTheme` call fills the remainder from the built-in dark/light fallback.
 */
export function convertVsCodeColorTheme(
  raw: unknown,
  meta: VsCodeThemeMeta,
): ThemeDefinition | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const document = raw as VsCodeColorThemeDocument;
  const rawColors = document.colors;
  if (!rawColors || typeof rawColors !== "object" || Array.isArray(rawColors)) {
    return null;
  }
  const colors = rawColors as Record<string, unknown>;

  const mapped: Partial<SemanticColorTokens> = {};
  for (const [token, sources] of Object.entries(TOKEN_SOURCES)) {
    if (!sources) continue;
    for (const source of sources) {
      const normalized = normalizeVsCodeColor(colors[source]);
      if (normalized) {
        mapped[token as keyof SemanticColorTokens] = normalized;
        break;
      }
    }
  }

  // A theme with no resolvable colors is not worth registering.
  if (Object.keys(mapped).length === 0) return null;

  const appearance = determineAppearance(document.type, meta.uiTheme);
  const name =
    typeof document.name === "string" && document.name.trim().length > 0
      ? document.name.trim()
      : meta.name;

  return {
    schemaVersion: THEME_SCHEMA_VERSION,
    id: slugifyThemeId(meta.id),
    name,
    appearance,
    colors: mapped,
  };
}
