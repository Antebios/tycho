import { createStore } from "solid-js/store";
import type { IconifyJSON } from "@iconify/types";
import {
  NO_ICON,
  registerIconCollection,
  resolveIconAsset,
  type IconAssetContext,
  type ResolvedIcon,
} from "../utils/iconAssetResolver";
import {
  compileFileIconTheme,
  compileProductIconTheme,
  resolveFileIcon,
  resolveProductIcon,
  validateFileIconTheme,
  validateProductIconTheme,
  type CompiledFileIconTheme,
  type CompiledProductIconTheme,
  type FileIconRequest,
  type IconFontDefinition,
  type IconThemeVariant,
} from "../utils/iconThemeHelpers";

/**
 * Runtime state for the two independent icon theme slots.
 *
 * Mirrors `appearanceStore`: themes are registered as descriptors with a lazy
 * `load()`, so a 1562-icon set costs nothing until the user selects the theme
 * that needs it. Colour themes stay a separate slot — selecting a dark colour
 * theme must not silently swap the user's icon set.
 *
 * Deliberately free of `@tauri-apps` imports so it evaluates in web mode; pack
 * installation arrives with the extension store in a later phase.
 */

export interface IconThemeLoadResult {
  /** Raw `*icon-theme.json` contents. Validated here, never trusted as-is. */
  document: unknown;
  /** Iconify sets this theme references through `iconify://` URIs. */
  collections?: Array<{
    prefix: string;
    data: IconifyJSON;
    palette?: boolean;
  }>;
  /** Present only for imported packs, which resolve files relative to a dir. */
  resolveAssetUrl?: (relativePath: string) => string | null;
}

export interface IconThemeSource {
  id: string;
  label: string;
  /** Identifies the owning extension, for display and uninstall. */
  packId?: string;
  load: () => Promise<IconThemeLoadResult>;
}

/** A theme slot may legitimately hold nothing — that is the "None" theme. */
export const NO_ICON_THEME_ID = "none";

interface IconThemeState {
  fileThemeId: string;
  productThemeId: string;
  fileThemeLabel: string;
  productThemeLabel: string;
  variant: IconThemeVariant;
  loading: boolean;
  error: string | null;
  warnings: string[];
  /** Bumped on every successful swap so consumers can re-render. */
  revision: number;
}

const [state, setState] = createStore<IconThemeState>({
  fileThemeId: NO_ICON_THEME_ID,
  productThemeId: NO_ICON_THEME_ID,
  fileThemeLabel: "None",
  productThemeLabel: "None",
  variant: "dark",
  loading: false,
  error: null,
  warnings: [],
  revision: 0,
});

const fileSources = new Map<string, IconThemeSource>();
const productSources = new Map<string, IconThemeSource>();

/*
 * Compiled themes and asset contexts are plain module state, not store state.
 * Putting a compiled theme with thousands of definitions into a Solid store
 * would deep-proxy every entry for reactivity nothing ever reads.
 */
let compiledFileTheme: CompiledFileIconTheme | null = null;
let compiledProductTheme: CompiledProductIconTheme | null = null;
let fileAssetContext: IconAssetContext = {};
let productAssetContext: IconAssetContext = {};

let pendingLoad: Promise<void> = Promise.resolve();

const FONT_STYLE_ELEMENT_ID = "tycho-icon-theme-fonts";

export function registerFileIconThemeSource(source: IconThemeSource): void {
  fileSources.set(source.id, source);
  setState("revision", (revision) => revision + 1);
}

export function registerProductIconThemeSource(source: IconThemeSource): void {
  productSources.set(source.id, source);
  setState("revision", (revision) => revision + 1);
}

/** Remove declarative extension sources while preserving Tycho's built-in themes. */
export function clearExtensionIconThemeSources(): void {
  for (const [id, source] of fileSources) {
    if (source.packId) fileSources.delete(id);
  }
  for (const [id, source] of productSources) {
    if (source.packId) productSources.delete(id);
  }
  setState("revision", (revision) => revision + 1);
}

export function availableFileIconThemes(): IconThemeSource[] {
  return [...fileSources.values()];
}

export function availableProductIconThemes(): IconThemeSource[] {
  return [...productSources.values()];
}

/**
 * CSS family name for a theme font. Namespaced per theme because two imported
 * packs commonly both declare a font with `id: "seti"`.
 */
function fontFamilyName(themeId: string, fontId: string | undefined): string {
  return `tycho-icons-${themeId}-${fontId ?? "default"}`;
}

/**
 * Emit `@font-face` rules for a theme's glyph fonts.
 *
 * Product icon themes are glyph-only in VS Code, so without this an imported
 * product theme renders nothing at all.
 */
function applyThemeFonts(
  themeId: string,
  fonts: IconFontDefinition[],
  resolveAssetUrl: ((relativePath: string) => string | null) | undefined,
  slot: "file" | "product",
): void {
  if (typeof document === "undefined") return;

  let styleElement = document.getElementById(
    `${FONT_STYLE_ELEMENT_ID}-${slot}`,
  ) as HTMLStyleElement | null;

  const rules: string[] = [];
  if (resolveAssetUrl) {
    for (const font of fonts) {
      const sources: string[] = [];
      for (const source of font.src) {
        const url = resolveAssetUrl(source.path);
        if (!url) continue;
        sources.push(`url("${url}") format("${source.format}")`);
      }
      if (sources.length === 0) continue;

      rules.push(
        [
          "@font-face {",
          `  font-family: "${fontFamilyName(themeId, font.id)}";`,
          `  src: ${sources.join(", ")};`,
          font.weight ? `  font-weight: ${font.weight};` : "",
          font.style ? `  font-style: ${font.style};` : "",
          "  font-display: block;",
          "}",
        ]
          .filter(Boolean)
          .join("\n"),
      );
    }
  }

  if (rules.length === 0) {
    styleElement?.remove();
    return;
  }

  if (!styleElement) {
    styleElement = document.createElement("style");
    styleElement.id = `${FONT_STYLE_ELEMENT_ID}-${slot}`;
    document.head.appendChild(styleElement);
  }
  styleElement.textContent = rules.join("\n\n");
}

function buildAssetContext(
  themeId: string,
  fonts: IconFontDefinition[],
  resolveAssetUrl: ((relativePath: string) => string | null) | undefined,
): IconAssetContext {
  const fontIds = new Set(fonts.map((font) => font.id));
  const defaultFontId = fonts[0]?.id;

  return {
    resolveAssetUrl,
    resolveFontFamily: (fontId) => {
      // VS Code treats the first declared font as the default when a
      // definition omits `fontId`.
      const effectiveId = fontId && fontIds.has(fontId) ? fontId : defaultFontId;
      if (effectiveId === undefined && fonts.length === 0) return null;
      return fontFamilyName(themeId, effectiveId);
    },
    // Built-ins have no asset dir; anything with one came from an import.
    trusted: resolveAssetUrl === undefined,
  };
}

function registerCollections(result: IconThemeLoadResult): void {
  for (const collection of result.collections ?? []) {
    registerIconCollection(collection.prefix, collection.data, {
      palette: collection.palette,
    });
  }
}

async function loadFileTheme(id: string): Promise<void> {
  if (id === NO_ICON_THEME_ID) {
    compiledFileTheme = null;
    fileAssetContext = {};
    applyThemeFonts(id, [], undefined, "file");
    setState({
      fileThemeId: id,
      fileThemeLabel: "None",
      warnings: [],
      error: null,
      revision: state.revision + 1,
    });
    return;
  }

  const source = fileSources.get(id);
  if (!source) throw new Error(`Unknown file icon theme: ${id}`);

  const result = await source.load();
  const validation = validateFileIconTheme(result.document);
  if (!validation.valid || !validation.document) {
    throw new Error(
      `File icon theme "${id}" is invalid: ${validation.errors.join(" ")}`,
    );
  }

  registerCollections(result);
  const compiled = compileFileIconTheme(validation.document);
  compiledFileTheme = compiled;
  fileAssetContext = buildAssetContext(id, compiled.fonts, result.resolveAssetUrl);
  applyThemeFonts(id, compiled.fonts, result.resolveAssetUrl, "file");

  setState({
    fileThemeId: id,
    fileThemeLabel: source.label,
    warnings: validation.warnings,
    error: null,
    revision: state.revision + 1,
  });
}

async function loadProductTheme(id: string): Promise<void> {
  if (id === NO_ICON_THEME_ID) {
    compiledProductTheme = null;
    productAssetContext = {};
    applyThemeFonts(id, [], undefined, "product");
    setState({
      productThemeId: id,
      productThemeLabel: "None",
      error: null,
      revision: state.revision + 1,
    });
    return;
  }

  const source = productSources.get(id);
  if (!source) throw new Error(`Unknown product icon theme: ${id}`);

  const result = await source.load();
  const validation = validateProductIconTheme(result.document);
  if (!validation.valid || !validation.document) {
    throw new Error(
      `Product icon theme "${id}" is invalid: ${validation.errors.join(" ")}`,
    );
  }

  registerCollections(result);
  const compiled = compileProductIconTheme(validation.document);
  compiledProductTheme = compiled;
  productAssetContext = buildAssetContext(
    id,
    compiled.fonts,
    result.resolveAssetUrl,
  );
  applyThemeFonts(id, compiled.fonts, result.resolveAssetUrl, "product");

  setState({
    productThemeId: id,
    productThemeLabel: source.label,
    error: null,
    revision: state.revision + 1,
  });
}

/**
 * Serialise theme swaps.
 *
 * Two quick selections would otherwise race, and the slower load could land
 * last and leave the UI showing a theme the user already moved off.
 */
function enqueue(work: () => Promise<void>): Promise<void> {
  const run = pendingLoad
    .catch(() => undefined)
    .then(async () => {
      setState({ loading: true });
      try {
        await work();
      } catch (error) {
        setState({
          error: error instanceof Error ? error.message : String(error),
        });
      } finally {
        setState({ loading: false });
      }
    });
  pendingLoad = run;
  return run;
}

export function setFileIconTheme(id: string): Promise<void> {
  return enqueue(() => loadFileTheme(id));
}

export function setProductIconTheme(id: string): Promise<void> {
  return enqueue(() => loadProductTheme(id));
}

export function setIconThemeVariant(variant: IconThemeVariant): void {
  if (state.variant === variant) return;
  setState({ variant, revision: state.revision + 1 });
}

/** Resolves once every queued theme load has settled. */
export function whenReady(): Promise<void> {
  return pendingLoad;
}

export function fileIconFor(request: FileIconRequest): ResolvedIcon {
  if (!compiledFileTheme) return NO_ICON;
  const definition = resolveFileIcon(
    compiledFileTheme,
    request,
    state.variant,
  );
  return resolveIconAsset(definition, fileAssetContext);
}

export function productIconFor(iconId: string): ResolvedIcon {
  if (!compiledProductTheme) return NO_ICON;
  return resolveIconAsset(
    resolveProductIcon(compiledProductTheme, iconId),
    productAssetContext,
  );
}

/** True when the active file theme asks the explorer to hide twisties. */
export function hidesExplorerArrows(): boolean {
  return compiledFileTheme?.hidesExplorerArrows ?? false;
}

export const iconThemeStore = {
  get state() {
    return state;
  },
  setFileIconTheme,
  setProductIconTheme,
  setIconThemeVariant,
  fileIconFor,
  productIconFor,
  hidesExplorerArrows,
  whenReady,
};

/** Test seam: module-level registries must be resettable between suites. */
export function resetIconThemeStore(): void {
  fileSources.clear();
  productSources.clear();
  compiledFileTheme = null;
  compiledProductTheme = null;
  fileAssetContext = {};
  productAssetContext = {};
  pendingLoad = Promise.resolve();
  setState({
    fileThemeId: NO_ICON_THEME_ID,
    productThemeId: NO_ICON_THEME_ID,
    fileThemeLabel: "None",
    productThemeLabel: "None",
    variant: "dark",
    loading: false,
    error: null,
    warnings: [],
    revision: 0,
  });
}
