import { fileExtensionCandidates, getLanguageId } from "./languageIds";
import { isImportableProductIconId } from "./productIconIds";

/**
 * Parsing, validation and resolution for the **native VS Code icon theme
 * format** — both `*icon-theme.json` (file icons) and
 * `*product-icon-theme.json` (UI icons).
 *
 * Tycho authors its own built-in themes in this same format rather than a
 * bespoke one, so an imported VS Code theme and a shipped Tycho theme travel
 * the identical code path. A resolution bug therefore shows up in Tycho's own
 * default theme instead of hiding until somebody imports a third-party pack.
 *
 * The one extension to the format is that `iconPath` also accepts an
 * `iconify://set/name` URI. See `iconAssetResolver.ts`.
 */

export const ICON_THEME_KIND_FILE = "file" as const;
export const ICON_THEME_KIND_PRODUCT = "product" as const;

/** Which override block applies. Mirrors VS Code's `light` / `highContrast`. */
export type IconThemeVariant = "dark" | "light" | "highContrast";

export interface IconFontSource {
  path: string;
  format: string;
}

export interface IconFontDefinition {
  id?: string;
  src: IconFontSource[];
  weight?: string;
  style?: string;
  size?: string;
}

/**
 * Either an image reference (`iconPath`) or a glyph in one of `fonts[]`.
 * VS Code allows both keys to be present; `iconPath` wins.
 */
export interface IconDefinition {
  iconPath?: string;
  fontCharacter?: string;
  fontColor?: string;
  fontSize?: string;
  fontId?: string;
}

/**
 * One layer of file/folder associations. The theme root is the default layer;
 * `light` and `highContrast` are override layers with the same shape.
 */
export interface FileIconAssociations {
  file?: string;
  folder?: string;
  folderExpanded?: string;
  rootFolder?: string;
  rootFolderExpanded?: string;
  folderNames?: Record<string, string>;
  folderNamesExpanded?: Record<string, string>;
  rootFolderNames?: Record<string, string>;
  rootFolderNamesExpanded?: Record<string, string>;
  fileExtensions?: Record<string, string>;
  fileNames?: Record<string, string>;
  languageIds?: Record<string, string>;
}

export interface FileIconThemeDocument extends FileIconAssociations {
  iconDefinitions: Record<string, IconDefinition>;
  fonts?: IconFontDefinition[];
  light?: FileIconAssociations;
  highContrast?: FileIconAssociations;
  hidesExplorerArrows?: boolean;
  showLanguageModeIcons?: boolean;
}

export interface ProductIconThemeDocument {
  fonts: IconFontDefinition[];
  iconDefinitions: Record<string, IconDefinition>;
}

export interface IconThemeValidationResult<TDocument> {
  valid: boolean;
  document: TDocument | null;
  errors: string[];
  /** Non-fatal problems. The theme still loads with these present. */
  warnings: string[];
}

/** What the caller knows about the row being rendered. */
export interface FileIconRequest {
  /** Base name only, never a full path. */
  name: string;
  isDirectory?: boolean;
  isExpanded?: boolean;
  isRoot?: boolean;
  /**
   * Immediate parent directory name. VS Code association keys may carry exactly
   * one parent segment (`system/win.ini`), never a deeper path.
   */
  parentName?: string;
  /** Overrides the table lookup when the caller already knows the language. */
  languageId?: string;
}

/**
 * Association maps with keys lowercased once at load time.
 *
 * A file list renders thousands of rows, and lowercasing every association key
 * on every row would make icon resolution scale with theme size rather than
 * row count. Compiling once keeps per-row work to a handful of map lookups.
 */
interface CompiledAssociations {
  file?: string;
  folder?: string;
  folderExpanded?: string;
  rootFolder?: string;
  rootFolderExpanded?: string;
  folderNames: Map<string, string>;
  folderNamesExpanded: Map<string, string>;
  rootFolderNames: Map<string, string>;
  rootFolderNamesExpanded: Map<string, string>;
  fileExtensions: Map<string, string>;
  fileNames: Map<string, string>;
  languageIds: Map<string, string>;
}

export interface CompiledFileIconTheme {
  kind: typeof ICON_THEME_KIND_FILE;
  iconDefinitions: Record<string, IconDefinition>;
  fonts: IconFontDefinition[];
  base: CompiledAssociations;
  light: CompiledAssociations | null;
  highContrast: CompiledAssociations | null;
  hidesExplorerArrows: boolean;
  showLanguageModeIcons: boolean;
  /** Skips language lookup entirely when no theme rule could consume it. */
  usesLanguageIds: boolean;
}

export interface CompiledProductIconTheme {
  kind: typeof ICON_THEME_KIND_PRODUCT;
  iconDefinitions: Record<string, IconDefinition>;
  fonts: IconFontDefinition[];
}

const MAX_ICON_DEFINITIONS = 20_000;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" && value !== null && !Array.isArray(value)
  );
}

function isStringMap(value: unknown): value is Record<string, string> {
  return (
    isPlainObject(value) &&
    Object.values(value).every((entry) => typeof entry === "string")
  );
}

function toLowercaseMap(source: unknown): Map<string, string> {
  const map = new Map<string, string>();
  if (!isPlainObject(source)) return map;
  for (const [key, value] of Object.entries(source)) {
    if (typeof value !== "string") continue;
    map.set(key.toLowerCase(), value);
  }
  return map;
}

function validateIconDefinitions(
  value: unknown,
  errors: string[],
  warnings: string[],
): Record<string, IconDefinition> {
  if (!isPlainObject(value)) {
    errors.push("`iconDefinitions` must be an object.");
    return {};
  }

  const entries = Object.entries(value);
  if (entries.length > MAX_ICON_DEFINITIONS) {
    errors.push(
      `\`iconDefinitions\` has ${entries.length} entries, above the ${MAX_ICON_DEFINITIONS} limit.`,
    );
    return {};
  }

  const definitions: Record<string, IconDefinition> = {};
  for (const [id, raw] of entries) {
    if (!isPlainObject(raw)) {
      warnings.push(`Icon definition "${id}" is not an object; skipped.`);
      continue;
    }

    const definition: IconDefinition = {};
    if (typeof raw.iconPath === "string") definition.iconPath = raw.iconPath;
    if (typeof raw.fontCharacter === "string")
      definition.fontCharacter = raw.fontCharacter;
    if (typeof raw.fontColor === "string") definition.fontColor = raw.fontColor;
    if (typeof raw.fontSize === "string") definition.fontSize = raw.fontSize;
    if (typeof raw.fontId === "string") definition.fontId = raw.fontId;

    if (!definition.iconPath && !definition.fontCharacter) {
      warnings.push(
        `Icon definition "${id}" has neither \`iconPath\` nor \`fontCharacter\`; skipped.`,
      );
      continue;
    }
    definitions[id] = definition;
  }
  return definitions;
}

function validateFonts(
  value: unknown,
  errors: string[],
  warnings: string[],
): IconFontDefinition[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    errors.push("`fonts` must be an array.");
    return [];
  }

  const fonts: IconFontDefinition[] = [];
  for (const [index, raw] of value.entries()) {
    if (!isPlainObject(raw)) {
      warnings.push(`Font entry ${index} is not an object; skipped.`);
      continue;
    }
    if (!Array.isArray(raw.src)) {
      warnings.push(`Font entry ${index} has no \`src\` array; skipped.`);
      continue;
    }

    const src: IconFontSource[] = [];
    for (const candidate of raw.src) {
      if (
        isPlainObject(candidate) &&
        typeof candidate.path === "string" &&
        typeof candidate.format === "string"
      ) {
        src.push({ path: candidate.path, format: candidate.format });
      }
    }
    if (src.length === 0) {
      warnings.push(`Font entry ${index} has no usable sources; skipped.`);
      continue;
    }

    const font: IconFontDefinition = { src };
    if (typeof raw.id === "string") font.id = raw.id;
    if (typeof raw.weight === "string") font.weight = raw.weight;
    if (typeof raw.style === "string") font.style = raw.style;
    if (typeof raw.size === "string") font.size = raw.size;
    fonts.push(font);
  }
  return fonts;
}

const ASSOCIATION_MAP_KEYS = [
  "folderNames",
  "folderNamesExpanded",
  "rootFolderNames",
  "rootFolderNamesExpanded",
  "fileExtensions",
  "fileNames",
  "languageIds",
] as const;

const ASSOCIATION_SCALAR_KEYS = [
  "file",
  "folder",
  "folderExpanded",
  "rootFolder",
  "rootFolderExpanded",
] as const;

function validateAssociations(
  value: Record<string, unknown>,
  label: string,
  warnings: string[],
): FileIconAssociations {
  const associations: FileIconAssociations = {};

  for (const key of ASSOCIATION_SCALAR_KEYS) {
    const entry = value[key];
    if (entry === undefined) continue;
    if (typeof entry !== "string") {
      warnings.push(`${label}.${key} must be a string; ignored.`);
      continue;
    }
    associations[key] = entry;
  }

  for (const key of ASSOCIATION_MAP_KEYS) {
    const entry = value[key];
    if (entry === undefined) continue;
    if (!isStringMap(entry)) {
      warnings.push(`${label}.${key} must map strings to strings; ignored.`);
      continue;
    }
    associations[key] = entry;
  }

  return associations;
}

export function validateFileIconTheme(
  value: unknown,
): IconThemeValidationResult<FileIconThemeDocument> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isPlainObject(value)) {
    return {
      valid: false,
      document: null,
      errors: ["Icon theme must be a JSON object."],
      warnings,
    };
  }

  const iconDefinitions = validateIconDefinitions(
    value.iconDefinitions,
    errors,
    warnings,
  );
  const fonts = validateFonts(value.fonts, errors, warnings);
  const associations = validateAssociations(value, "theme", warnings);

  const document: FileIconThemeDocument = {
    ...associations,
    iconDefinitions,
    fonts,
  };

  if (isPlainObject(value.light)) {
    document.light = validateAssociations(value.light, "light", warnings);
  } else if (value.light !== undefined) {
    warnings.push("`light` must be an object; ignored.");
  }

  if (isPlainObject(value.highContrast)) {
    document.highContrast = validateAssociations(
      value.highContrast,
      "highContrast",
      warnings,
    );
  } else if (value.highContrast !== undefined) {
    warnings.push("`highContrast` must be an object; ignored.");
  }

  if (typeof value.hidesExplorerArrows === "boolean")
    document.hidesExplorerArrows = value.hidesExplorerArrows;
  if (typeof value.showLanguageModeIcons === "boolean")
    document.showLanguageModeIcons = value.showLanguageModeIcons;

  if (errors.length === 0 && Object.keys(iconDefinitions).length === 0) {
    errors.push("Icon theme defines no usable icons.");
  }

  return {
    valid: errors.length === 0,
    document: errors.length === 0 ? document : null,
    errors,
    warnings,
  };
}

export function validateProductIconTheme(
  value: unknown,
): IconThemeValidationResult<ProductIconThemeDocument> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isPlainObject(value)) {
    return {
      valid: false,
      document: null,
      errors: ["Product icon theme must be a JSON object."],
      warnings,
    };
  }

  const fonts = validateFonts(value.fonts, errors, warnings);
  const iconDefinitions = validateIconDefinitions(
    value.iconDefinitions,
    errors,
    warnings,
  );

  /*
   * VS Code product icon themes are glyph-only. Tycho additionally accepts
   * `iconPath` so a built-in theme can be authored against Iconify, but an
   * imported pack that declares neither a font nor any path is unusable.
   */
  const definitionValues = Object.values(iconDefinitions);
  const needsFont = definitionValues.some(
    (definition) => definition.fontCharacter && !definition.iconPath,
  );
  if (needsFont && fonts.length === 0) {
    errors.push("Product icon theme uses glyphs but declares no `fonts`.");
  }

  for (const id of Object.keys(iconDefinitions)) {
    if (!isImportableProductIconId(id)) {
      warnings.push(
        `Icon id "${id}" uses Tycho's reserved namespace but is not a known Tycho icon; ignored.`,
      );
      delete iconDefinitions[id];
    }
  }

  if (errors.length === 0 && Object.keys(iconDefinitions).length === 0) {
    errors.push("Product icon theme defines no usable icons.");
  }

  return {
    valid: errors.length === 0,
    document: errors.length === 0 ? { fonts, iconDefinitions } : null,
    errors,
    warnings,
  };
}

function compileAssociations(
  associations: FileIconAssociations,
): CompiledAssociations {
  return {
    file: associations.file,
    folder: associations.folder,
    folderExpanded: associations.folderExpanded,
    rootFolder: associations.rootFolder,
    rootFolderExpanded: associations.rootFolderExpanded,
    folderNames: toLowercaseMap(associations.folderNames),
    folderNamesExpanded: toLowercaseMap(associations.folderNamesExpanded),
    rootFolderNames: toLowercaseMap(associations.rootFolderNames),
    rootFolderNamesExpanded: toLowercaseMap(
      associations.rootFolderNamesExpanded,
    ),
    fileExtensions: toLowercaseMap(associations.fileExtensions),
    fileNames: toLowercaseMap(associations.fileNames),
    languageIds: toLowercaseMap(associations.languageIds),
  };
}

export function compileFileIconTheme(
  document: FileIconThemeDocument,
): CompiledFileIconTheme {
  const base = compileAssociations(document);
  const light = document.light ? compileAssociations(document.light) : null;
  const highContrast = document.highContrast
    ? compileAssociations(document.highContrast)
    : null;

  return {
    kind: ICON_THEME_KIND_FILE,
    iconDefinitions: document.iconDefinitions,
    fonts: document.fonts ?? [],
    base,
    light,
    highContrast,
    hidesExplorerArrows: document.hidesExplorerArrows ?? false,
    showLanguageModeIcons: document.showLanguageModeIcons ?? true,
    usesLanguageIds:
      base.languageIds.size > 0 ||
      (light?.languageIds.size ?? 0) > 0 ||
      (highContrast?.languageIds.size ?? 0) > 0,
  };
}

export function compileProductIconTheme(
  document: ProductIconThemeDocument,
): CompiledProductIconTheme {
  return {
    kind: ICON_THEME_KIND_PRODUCT,
    iconDefinitions: document.iconDefinitions,
    fonts: document.fonts,
  };
}

/**
 * Override layers first, then the base layer.
 *
 * VS Code compiles these to CSS where a `light` rule and a base rule have the
 * same selector specificity, so the light rule wins only when it exists. That
 * is a *per-level* fallback, not an all-or-nothing switch: a light theme that
 * overrides only `fileNames` still inherits base `fileExtensions`.
 */
function layersFor(
  theme: CompiledFileIconTheme,
  variant: IconThemeVariant,
): CompiledAssociations[] {
  if (variant === "light" && theme.light) return [theme.light, theme.base];
  if (variant === "highContrast" && theme.highContrast)
    return [theme.highContrast, theme.base];
  return [theme.base];
}

type LevelProbe = (layer: CompiledAssociations) => string | undefined;

function folderProbes(request: FileIconRequest): LevelProbe[] {
  const name = request.name.toLowerCase();
  const parentKey = request.parentName
    ? `${request.parentName.toLowerCase()}/${name}`
    : null;
  const probes: LevelProbe[] = [];

  const named = (
    pick: (layer: CompiledAssociations) => Map<string, string>,
  ): void => {
    if (parentKey) probes.push((layer) => pick(layer).get(parentKey));
    probes.push((layer) => pick(layer).get(name));
  };

  if (request.isRoot && request.isExpanded) {
    named((layer) => layer.rootFolderNamesExpanded);
    probes.push((layer) => layer.rootFolderExpanded);
  }
  if (request.isRoot) {
    named((layer) => layer.rootFolderNames);
    probes.push((layer) => layer.rootFolder);
  }
  if (request.isExpanded) {
    named((layer) => layer.folderNamesExpanded);
    probes.push((layer) => layer.folderExpanded);
  }
  named((layer) => layer.folderNames);
  probes.push((layer) => layer.folder);

  return probes;
}

function fileProbes(
  request: FileIconRequest,
  theme: CompiledFileIconTheme,
): LevelProbe[] {
  const name = request.name.toLowerCase();
  const parent = request.parentName?.toLowerCase();
  const probes: LevelProbe[] = [];

  if (parent) probes.push((layer) => layer.fileNames.get(`${parent}/${name}`));
  probes.push((layer) => layer.fileNames.get(name));

  /*
   * Longest suffix first, so `lib.d.ts` prefers a `d.ts` rule over the generic
   * `ts` rule. VS Code leaves this to CSS source order, which makes it depend
   * on JSON key order; resolving longest-first is what theme authors mean.
   */
  for (const extension of fileExtensionCandidates(name)) {
    if (parent)
      probes.push((layer) =>
        layer.fileExtensions.get(`${parent}/${extension}`),
      );
    probes.push((layer) => layer.fileExtensions.get(extension));
  }

  if (theme.usesLanguageIds) {
    const languageId = request.languageId ?? getLanguageId(request.name);
    if (languageId) {
      const key = languageId.toLowerCase();
      probes.push((layer) => layer.languageIds.get(key));
    }
  }

  probes.push((layer) => layer.file);
  return probes;
}

/**
 * Resolve the `iconDefinitions` key for a row, or `null` when the theme has no
 * icon for it (including a deliberately empty theme).
 *
 * Associations that point at a missing definition are skipped rather than
 * returned, matching VS Code, where such a rule generates no CSS at all.
 */
export function resolveFileIconId(
  theme: CompiledFileIconTheme,
  request: FileIconRequest,
  variant: IconThemeVariant = "dark",
): string | null {
  const layers = layersFor(theme, variant);
  const probes = request.isDirectory
    ? folderProbes(request)
    : fileProbes(request, theme);

  for (const probe of probes) {
    for (const layer of layers) {
      const id = probe(layer);
      if (id && theme.iconDefinitions[id]) return id;
    }
  }
  return null;
}

export function resolveFileIcon(
  theme: CompiledFileIconTheme,
  request: FileIconRequest,
  variant: IconThemeVariant = "dark",
): IconDefinition | null {
  const id = resolveFileIconId(theme, request, variant);
  return id ? theme.iconDefinitions[id] : null;
}

export function resolveProductIcon(
  theme: CompiledProductIconTheme,
  iconId: string,
): IconDefinition | null {
  return theme.iconDefinitions[iconId] ?? null;
}
