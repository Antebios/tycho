export const THEME_SCHEMA_VERSION = 1 as const;

export type ThemeAppearance = "dark" | "light";
export type ThemeSource = "tycho" | "system" | "omarchy";
export type RadiusPreset = "square" | "subtle" | "rounded";

export interface SemanticColorTokens {
  appBackground: string;
  surface: string;
  surfaceMenu: string;
  surfacePanel: string;
  surfaceElevated: string;
  surfaceInput: string;
  surfaceTable: string;
  surfaceTableAlternate: string;
  surfaceHover: string;
  surfaceSelected: string;
  border: string;
  borderSubtle: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentHover: string;
  accentMuted: string;
  selectionBackground: string;
  selectionForeground: string;
  focus: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  statusBackground: string;
  statusBorder: string;
  statusForeground: string;
  overlay: string;
  shadow: string;
  terminalBackground: string;
  terminalForeground: string;
  terminalCursor: string;
  terminalSelection: string;
  terminalAnsiBlack: string;
  terminalAnsiRed: string;
  terminalAnsiGreen: string;
  terminalAnsiYellow: string;
  terminalAnsiBlue: string;
  terminalAnsiMagenta: string;
  terminalAnsiCyan: string;
  terminalAnsiWhite: string;
  terminalAnsiBrightBlack: string;
  terminalAnsiBrightRed: string;
  terminalAnsiBrightGreen: string;
  terminalAnsiBrightYellow: string;
  terminalAnsiBrightBlue: string;
  terminalAnsiBrightMagenta: string;
  terminalAnsiBrightCyan: string;
  terminalAnsiBrightWhite: string;
}

export interface ThemeDefinition {
  schemaVersion: typeof THEME_SCHEMA_VERSION;
  id: string;
  name: string;
  author?: string;
  sourceUrl?: string;
  license?: string;
  appearance: ThemeAppearance;
  colors: Partial<SemanticColorTokens>;
  style?: {
    uiFontFamily?: string;
    monospaceFontFamily?: string;
    radiusPreset?: RadiusPreset;
  };
}

export interface AppearanceSettings {
  source: ThemeSource;
  themeId: string;
  uiFontFamily: string | null;
  monospaceFontFamily: string | null;
  radiusPreset: RadiusPreset;
}

export interface ResolvedTheme {
  id: string;
  name: string;
  appearance: ThemeAppearance;
  colors: SemanticColorTokens;
}

export interface ThemeValidationResult {
  valid: boolean;
  definition: ThemeDefinition | null;
  errors: string[];
}

export const SEMANTIC_COLOR_TOKEN_KEYS = [
  "appBackground",
  "surface",
  "surfaceMenu",
  "surfacePanel",
  "surfaceElevated",
  "surfaceInput",
  "surfaceTable",
  "surfaceTableAlternate",
  "surfaceHover",
  "surfaceSelected",
  "border",
  "borderSubtle",
  "text",
  "textMuted",
  "textFaint",
  "accent",
  "accentHover",
  "accentMuted",
  "selectionBackground",
  "selectionForeground",
  "focus",
  "success",
  "warning",
  "error",
  "info",
  "statusBackground",
  "statusBorder",
  "statusForeground",
  "overlay",
  "shadow",
  "terminalBackground",
  "terminalForeground",
  "terminalCursor",
  "terminalSelection",
  "terminalAnsiBlack",
  "terminalAnsiRed",
  "terminalAnsiGreen",
  "terminalAnsiYellow",
  "terminalAnsiBlue",
  "terminalAnsiMagenta",
  "terminalAnsiCyan",
  "terminalAnsiWhite",
  "terminalAnsiBrightBlack",
  "terminalAnsiBrightRed",
  "terminalAnsiBrightGreen",
  "terminalAnsiBrightYellow",
  "terminalAnsiBrightBlue",
  "terminalAnsiBrightMagenta",
  "terminalAnsiBrightCyan",
  "terminalAnsiBrightWhite",
] as const satisfies readonly (keyof SemanticColorTokens)[];

export const THEME_TOKEN_CSS_PROPERTIES: Record<
  keyof SemanticColorTokens,
  string
> = {
  appBackground: "--theme-app-background",
  surface: "--theme-surface",
  surfaceMenu: "--theme-surface-menu",
  surfacePanel: "--theme-surface-panel",
  surfaceElevated: "--theme-surface-elevated",
  surfaceInput: "--theme-surface-input",
  surfaceTable: "--theme-surface-table",
  surfaceTableAlternate: "--theme-surface-table-alternate",
  surfaceHover: "--theme-surface-hover",
  surfaceSelected: "--theme-surface-selected",
  border: "--theme-border",
  borderSubtle: "--theme-border-subtle",
  text: "--theme-text",
  textMuted: "--theme-text-muted",
  textFaint: "--theme-text-faint",
  accent: "--theme-accent",
  accentHover: "--theme-accent-hover",
  accentMuted: "--theme-accent-muted",
  selectionBackground: "--theme-selection-background",
  selectionForeground: "--theme-selection-foreground",
  focus: "--theme-focus",
  success: "--theme-success",
  warning: "--theme-warning",
  error: "--theme-error",
  info: "--theme-info",
  statusBackground: "--theme-status-background",
  statusBorder: "--theme-status-border",
  statusForeground: "--theme-status-foreground",
  overlay: "--theme-overlay",
  shadow: "--theme-shadow",
  terminalBackground: "--theme-terminal-background",
  terminalForeground: "--theme-terminal-foreground",
  terminalCursor: "--theme-terminal-cursor",
  terminalSelection: "--theme-terminal-selection",
  terminalAnsiBlack: "--theme-terminal-ansi-black",
  terminalAnsiRed: "--theme-terminal-ansi-red",
  terminalAnsiGreen: "--theme-terminal-ansi-green",
  terminalAnsiYellow: "--theme-terminal-ansi-yellow",
  terminalAnsiBlue: "--theme-terminal-ansi-blue",
  terminalAnsiMagenta: "--theme-terminal-ansi-magenta",
  terminalAnsiCyan: "--theme-terminal-ansi-cyan",
  terminalAnsiWhite: "--theme-terminal-ansi-white",
  terminalAnsiBrightBlack: "--theme-terminal-ansi-bright-black",
  terminalAnsiBrightRed: "--theme-terminal-ansi-bright-red",
  terminalAnsiBrightGreen: "--theme-terminal-ansi-bright-green",
  terminalAnsiBrightYellow: "--theme-terminal-ansi-bright-yellow",
  terminalAnsiBrightBlue: "--theme-terminal-ansi-bright-blue",
  terminalAnsiBrightMagenta: "--theme-terminal-ansi-bright-magenta",
  terminalAnsiBrightCyan: "--theme-terminal-ansi-bright-cyan",
  terminalAnsiBrightWhite: "--theme-terminal-ansi-bright-white",
};

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
const THEME_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_DEFINITION_KEYS = new Set([
  "schemaVersion",
  "id",
  "name",
  "author",
  "sourceUrl",
  "license",
  "appearance",
  "colors",
  "style",
]);
const ALLOWED_STYLE_KEYS = new Set([
  "uiFontFamily",
  "monospaceFontFamily",
  "radiusPreset",
]);
const COLOR_KEYS = new Set<string>(SEMANTIC_COLOR_TOKEN_KEYS);

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const color = value.trim();
  if (!HEX_COLOR_PATTERN.test(color)) return null;
  return color.toLowerCase();
}

function parseHex(color: string): [number, number, number] {
  return [
    Number.parseInt(color.slice(1, 3), 16),
    Number.parseInt(color.slice(3, 5), 16),
    Number.parseInt(color.slice(5, 7), 16),
  ];
}

function toHex(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, "0");
}

export function blendColors(
  first: string,
  second: string,
  secondWeight: number,
): string {
  const a = parseHex(first);
  const b = parseHex(second);
  const weight = Math.max(0, Math.min(1, secondWeight));
  return `#${toHex(a[0] * (1 - weight) + b[0] * weight)}${toHex(
    a[1] * (1 - weight) + b[1] * weight,
  )}${toHex(a[2] * (1 - weight) + b[2] * weight)}`;
}

export function relativeLuminance(color: string): number {
  const channels = parseHex(color).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function contrastRatio(first: string, second: string): number {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second));
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

export function classifyAppearance(background: string): ThemeAppearance {
  return relativeLuminance(background) > 0.35 ? "light" : "dark";
}

export function deriveSemanticColors(
  colors: Partial<SemanticColorTokens>,
  fallback: SemanticColorTokens,
): SemanticColorTokens {
  const normalized: Partial<SemanticColorTokens> = {};
  for (const key of SEMANTIC_COLOR_TOKEN_KEYS) {
    const color = normalizeHexColor(colors[key]);
    if (color) normalized[key] = color;
  }

  const appBackground = normalized.appBackground ?? fallback.appBackground;
  const surface =
    normalized.surface ?? blendColors(appBackground, fallback.surface, 0.35);
  const text = normalized.text ?? fallback.text;
  const accent = normalized.accent ?? fallback.accent;
  const appearance = classifyAppearance(appBackground);
  const contrastAnchor = appearance === "dark" ? "#ffffff" : "#000000";
  const mutedAnchor = appearance === "dark" ? "#ffffff" : "#000000";

  const result: SemanticColorTokens = {
    ...fallback,
    ...normalized,
    appBackground,
    surface,
    surfaceMenu:
      normalized.surfaceMenu ??
      blendColors(
        surface,
        contrastAnchor,
        appearance === "dark" ? 0.02 : 0.025,
      ),
    surfacePanel:
      normalized.surfacePanel ??
      blendColors(
        surface,
        contrastAnchor,
        appearance === "dark" ? 0.035 : 0.04,
      ),
    surfaceElevated:
      normalized.surfaceElevated ??
      blendColors(
        surface,
        contrastAnchor,
        appearance === "dark" ? 0.07 : 0.075,
      ),
    surfaceInput:
      normalized.surfaceInput ??
      blendColors(
        surface,
        contrastAnchor,
        appearance === "dark" ? 0.055 : 0.04,
      ),
    surfaceTable:
      normalized.surfaceTable ?? blendColors(appBackground, surface, 0.65),
    surfaceTableAlternate:
      normalized.surfaceTableAlternate ??
      blendColors(
        surface,
        contrastAnchor,
        appearance === "dark" ? 0.045 : 0.035,
      ),
    surfaceHover: normalized.surfaceHover ?? blendColors(surface, accent, 0.08),
    surfaceSelected:
      normalized.surfaceSelected ?? blendColors(surface, accent, 0.16),
    border:
      normalized.border ??
      blendColors(surface, mutedAnchor, appearance === "dark" ? 0.14 : 0.2),
    borderSubtle:
      normalized.borderSubtle ??
      blendColors(surface, mutedAnchor, appearance === "dark" ? 0.08 : 0.12),
    text,
    textMuted: normalized.textMuted ?? blendColors(text, surface, 0.34),
    textFaint: normalized.textFaint ?? blendColors(text, surface, 0.5),
    accent,
    accentHover:
      normalized.accentHover ??
      blendColors(accent, contrastAnchor, appearance === "dark" ? 0.12 : 0.16),
    accentMuted: normalized.accentMuted ?? blendColors(surface, accent, 0.22),
    selectionBackground:
      normalized.selectionBackground ?? blendColors(surface, accent, 0.3),
    selectionForeground: normalized.selectionForeground ?? text,
    focus: normalized.focus ?? accent,
    terminalBackground: normalized.terminalBackground ?? appBackground,
    terminalForeground: normalized.terminalForeground ?? text,
    terminalCursor: normalized.terminalCursor ?? text,
    terminalSelection:
      normalized.terminalSelection ?? blendColors(appBackground, accent, 0.32),
  };

  if (contrastRatio(result.text, result.surface) < 4.5)
    result.text = fallback.text;
  if (
    contrastRatio(result.selectionForeground, result.selectionBackground) < 4.5
  ) {
    result.selectionForeground =
      contrastRatio("#ffffff", result.selectionBackground) >= 4.5
        ? "#ffffff"
        : "#000000";
  }
  return result;
}

export function validateThemeDefinition(
  value: unknown,
  fallbackColors?: SemanticColorTokens,
): ThemeValidationResult {
  const errors: string[] = [];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {
      valid: false,
      definition: null,
      errors: ["Theme must be a JSON object."],
    };
  }

  const candidate = value as Record<string, unknown>;
  for (const key of Object.keys(candidate)) {
    if (!ALLOWED_DEFINITION_KEYS.has(key))
      errors.push(`Unsupported theme field: ${key}`);
  }
  if (candidate.schemaVersion !== THEME_SCHEMA_VERSION)
    errors.push("Unsupported theme schema version.");
  if (
    typeof candidate.id !== "string" ||
    !THEME_ID_PATTERN.test(candidate.id)
  ) {
    errors.push(
      "Theme id must use lowercase letters, digits, and single hyphens.",
    );
  }
  if (
    typeof candidate.name !== "string" ||
    candidate.name.trim().length === 0
  ) {
    errors.push("Theme name is required.");
  }
  if (candidate.appearance !== "dark" && candidate.appearance !== "light") {
    errors.push("Theme appearance must be dark or light.");
  }
  if (
    !candidate.colors ||
    typeof candidate.colors !== "object" ||
    Array.isArray(candidate.colors)
  ) {
    errors.push("Theme colors must be an object.");
  }

  const normalizedColors: Partial<SemanticColorTokens> = {};
  if (
    candidate.colors &&
    typeof candidate.colors === "object" &&
    !Array.isArray(candidate.colors)
  ) {
    for (const [key, rawColor] of Object.entries(
      candidate.colors as Record<string, unknown>,
    )) {
      if (!COLOR_KEYS.has(key)) {
        errors.push(`Unsupported color token: ${key}`);
        continue;
      }
      const color = normalizeHexColor(rawColor);
      if (!color)
        errors.push(`Invalid color for ${key}. Use #RRGGBB or #RRGGBBAA.`);
      else normalizedColors[key as keyof SemanticColorTokens] = color;
    }
  }

  let style: ThemeDefinition["style"];
  if (candidate.style !== undefined) {
    if (
      !candidate.style ||
      typeof candidate.style !== "object" ||
      Array.isArray(candidate.style)
    ) {
      errors.push("Theme style must be an object.");
    } else {
      const rawStyle = candidate.style as Record<string, unknown>;
      for (const key of Object.keys(rawStyle)) {
        if (!ALLOWED_STYLE_KEYS.has(key))
          errors.push(`Unsupported style field: ${key}`);
      }
      const radius = rawStyle.radiusPreset;
      if (
        radius !== undefined &&
        radius !== "square" &&
        radius !== "subtle" &&
        radius !== "rounded"
      ) {
        errors.push("Theme radiusPreset must be square, subtle, or rounded.");
      }
      style = {
        uiFontFamily:
          typeof rawStyle.uiFontFamily === "string"
            ? rawStyle.uiFontFamily.trim() || undefined
            : undefined,
        monospaceFontFamily:
          typeof rawStyle.monospaceFontFamily === "string"
            ? rawStyle.monospaceFontFamily.trim() || undefined
            : undefined,
        radiusPreset: radius as RadiusPreset | undefined,
      };
    }
  }

  if (errors.length > 0) return { valid: false, definition: null, errors };

  const definition: ThemeDefinition = {
    schemaVersion: THEME_SCHEMA_VERSION,
    id: candidate.id as string,
    name: (candidate.name as string).trim(),
    appearance: candidate.appearance as ThemeAppearance,
    colors: fallbackColors
      ? deriveSemanticColors(normalizedColors, fallbackColors)
      : normalizedColors,
    ...(typeof candidate.author === "string" && candidate.author.trim()
      ? { author: candidate.author.trim() }
      : {}),
    ...(typeof candidate.sourceUrl === "string" && candidate.sourceUrl.trim()
      ? { sourceUrl: candidate.sourceUrl.trim() }
      : {}),
    ...(typeof candidate.license === "string" && candidate.license.trim()
      ? { license: candidate.license.trim() }
      : {}),
    ...(style ? { style } : {}),
  };
  return { valid: true, definition, errors: [] };
}

export function resolveTheme(
  definition: ThemeDefinition,
  fallback: ThemeDefinition,
): ResolvedTheme {
  const fallbackColors = deriveSemanticColors(
    fallback.colors,
    fallback.colors as SemanticColorTokens,
  );
  return {
    id: definition.id,
    name: definition.name,
    appearance: definition.appearance,
    colors: deriveSemanticColors(definition.colors, fallbackColors),
  };
}

export function normalizeThemeSource(value: unknown): ThemeSource {
  return value === "system" || value === "omarchy" ? value : "tycho";
}

export function normalizeRadiusPreset(value: unknown): RadiusPreset {
  return value === "square" || value === "rounded" ? value : "subtle";
}
