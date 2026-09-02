import { getIconData, iconToSVG, matchIconName, replaceIDs } from "@iconify/utils";
import type { IconifyJSON } from "@iconify/types";
import type { IconDefinition } from "./iconThemeHelpers";

/**
 * Turns an `iconPath` / glyph pair from a theme into something renderable.
 *
 * Three sources have to collapse into one shape so `Icon.tsx` stays a dumb
 * renderer:
 *   1. `iconify://set/name` — Tycho's one extension to the VS Code format,
 *      resolved from collections bundled at build time (never over network).
 *   2. A pack-relative `.svg` / `.png` path from an imported extension.
 *   3. A `fontCharacter` glyph from a WOFF declared in the theme's `fonts[]`.
 */

export const ICONIFY_URI_SCHEME = "iconify://";

/** Image types an imported pack may reference. */
const ALLOWED_ASSET_EXTENSIONS = new Set(["svg", "png"]);

export interface ResolvedSvgIcon {
  kind: "svg";
  body: string;
  viewBox: string;
  width: number;
  height: number;
  /**
   * True when the artwork carries its own colours. Palette icons must NOT be
   * tinted with `currentColor` or a `vscode-icons` file icon turns into a
   * silhouette; monochrome icons must be, or they cannot follow the theme.
   */
  palette: boolean;
  /** Bundled build-time data is trusted; imported pack markup is not. */
  trusted: boolean;
}

export interface ResolvedImageIcon {
  kind: "image";
  url: string;
}

export interface ResolvedGlyphIcon {
  kind: "glyph";
  character: string;
  fontFamily: string | null;
  fontColor?: string;
  fontSize?: string;
}

export interface ResolvedNoIcon {
  kind: "none";
}

export type ResolvedIcon =
  | ResolvedSvgIcon
  | ResolvedImageIcon
  | ResolvedGlyphIcon
  | ResolvedNoIcon;

export const NO_ICON: ResolvedNoIcon = { kind: "none" };

export interface IconAssetContext {
  /**
   * Maps a validated pack-relative path to a URL the webview can load.
   * Absent for built-in themes, which never reference pack files.
   */
  resolveAssetUrl?: (relativePath: string) => string | null;
  /** Maps a theme `fontId` to the CSS family registered for it. */
  resolveFontFamily?: (fontId: string | undefined) => string | null;
  /** Defaults to false: anything not explicitly trusted gets sanitized. */
  trusted?: boolean;
}

interface RegisteredCollection {
  data: IconifyJSON;
  palette: boolean;
}

const collections = new Map<string, RegisteredCollection>();
const buildCache = new Map<string, ResolvedSvgIcon | null>();

/**
 * Register an Iconify collection. Collections are imported as JSON at build
 * time and handed here, so icon lookup never touches the network — which is
 * the whole reason Tycho does not use Iconify's own web component.
 */
export function registerIconCollection(
  prefix: string,
  data: IconifyJSON,
  options?: { palette?: boolean },
): void {
  collections.set(prefix, {
    data,
    // `info.palette` is how Iconify marks multi-colour sets such as vscode-icons.
    palette: options?.palette ?? data.info?.palette ?? false,
  });
  for (const key of [...buildCache.keys()]) {
    if (key.startsWith(`${prefix}:`)) buildCache.delete(key);
  }
}

export function hasIconCollection(prefix: string): boolean {
  return collections.has(prefix);
}

export function registeredIconCollections(): string[] {
  return [...collections.keys()];
}

/** Test seam: collections are module state, so suites must be able to reset. */
export function clearIconCollections(): void {
  collections.clear();
  buildCache.clear();
}

/**
 * Parse `iconify://<collection>:<name>`.
 *
 * The separator is a colon because that is Iconify's own `prefix:name` form,
 * and because `scripts/generate-icon-subsets.mjs` scans the theme manifests for
 * exactly this shape to decide which icons to ship. If the two ever disagree,
 * every icon in the app resolves to nothing at runtime while the build, the
 * typecheck, and the subset generator all stay green — so keep this in step
 * with the generator's regex.
 */
export function parseIconifyUri(
  value: string,
): { collection: string; name: string } | null {
  if (!value.startsWith(ICONIFY_URI_SCHEME)) return null;

  const rest = value.slice(ICONIFY_URI_SCHEME.length);
  const separator = rest.indexOf(":");
  if (separator <= 0) return null;

  const collection = rest.slice(0, separator);
  const name = rest.slice(separator + 1);
  if (!name) return null;

  // Iconify's own name grammar, so a typo fails here instead of at render.
  if (!matchIconName.test(collection) || !matchIconName.test(name)) return null;
  return { collection, name };
}

/**
 * Build renderable SVG for `collection:name`, or `null` when the collection is
 * not loaded or has no such icon.
 */
export function resolveIconifyIcon(
  collection: string,
  name: string,
): ResolvedSvgIcon | null {
  const cacheKey = `${collection}:${name}`;
  const cached = buildCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const registered = collections.get(collection);
  if (!registered) {
    buildCache.set(cacheKey, null);
    return null;
  }

  // getIconData resolves aliases and parent-icon chains for us.
  const iconData = getIconData(registered.data, name);
  if (!iconData) {
    buildCache.set(cacheKey, null);
    return null;
  }

  const built = iconToSVG(iconData);
  /*
   * `iconData.width`/`height` are optional, but `iconToSVG` always emits a
   * viewBox, so the artwork's intrinsic box is read from there. It is kept so
   * the renderer can preserve aspect ratio for non-square icons.
   */
  const [, , viewBoxWidth, viewBoxHeight] = built.attributes.viewBox
    .split(/\s+/)
    .map(Number);

  const resolved: ResolvedSvgIcon = {
    kind: "svg",
    body: built.body,
    viewBox: built.attributes.viewBox,
    width: Number.isFinite(viewBoxWidth) && viewBoxWidth > 0 ? viewBoxWidth : 16,
    height:
      Number.isFinite(viewBoxHeight) && viewBoxHeight > 0 ? viewBoxHeight : 16,
    palette: registered.palette,
    trusted: true,
  };
  buildCache.set(cacheKey, resolved);
  return resolved;
}

/**
 * Give each rendered instance unique internal IDs.
 *
 * Palette icons often contain `<linearGradient id="a">`. Rendering the same
 * icon on 500 file rows would emit 500 elements sharing one ID, and every
 * reference would resolve to whichever landed in the document first.
 */
export function uniquifyIconBody(body: string): string {
  return body.includes("id=") ? replaceIDs(body) : body;
}

/**
 * Validate and normalise a pack-relative asset path.
 *
 * These strings come from imported extension JSON, so they are attacker
 * controlled in the threat model: a path such as `../../../etc/passwd` or an
 * absolute `C:\Windows\...` must never reach the filesystem or the asset
 * protocol. Returns `null` for anything not plainly inside the pack.
 */
export function normalizePackRelativePath(rawPath: string): string | null {
  if (typeof rawPath !== "string") return null;
  const path = rawPath.trim();
  if (!path) return null;

  // Percent escapes only exist here to smuggle `..` or a scheme past checks.
  if (path.includes("%")) return null;
  // Any scheme (file:, http:, data:, javascript:) leaves the pack.
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return null;
  // Absolute POSIX, UNC, and Windows drive paths.
  if (path.startsWith("/") || path.startsWith("\\")) return null;
  if (/^[a-z]:/i.test(path)) return null;
  if (path.includes("\\")) return null;
  if (path.includes("\0")) return null;

  const segments: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "" || segment === ".") continue;
    // Refuse traversal outright rather than collapsing it, so a path that
    // *tried* to escape is rejected instead of silently rewritten.
    if (segment === "..") return null;
    segments.push(segment);
  }
  if (segments.length === 0) return null;

  const fileName = segments[segments.length - 1];
  const extension = fileName.includes(".")
    ? fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase()
    : "";
  if (!ALLOWED_ASSET_EXTENSIONS.has(extension)) return null;

  return segments.join("/");
}

/**
 * Turn a theme's `fontCharacter` into the character it names.
 *
 * VS Code themes carry the CSS `content` form, so the JSON string `"\\E001"`
 * arrives here as the five characters `\E001` rather than one glyph. Rendering
 * it verbatim would print the escape as text — the same class of bug as an
 * unresolved ligature.
 */
export function decodeFontCharacter(value: string): string {
  const match = /^\\([0-9a-f]{1,6})$/i.exec(value.trim());
  if (!match) return value;

  const codePoint = Number.parseInt(match[1], 16);
  if (!Number.isFinite(codePoint) || codePoint > 0x10ffff) return value;
  return String.fromCodePoint(codePoint);
}

/**
 * Collapse a theme's icon definition into one renderable shape.
 * `iconPath` wins over a glyph when a definition carries both, matching VS Code.
 */
export function resolveIconAsset(
  definition: IconDefinition | null | undefined,
  context: IconAssetContext = {},
): ResolvedIcon {
  if (!definition) return NO_ICON;

  if (definition.iconPath) {
    const iconify = parseIconifyUri(definition.iconPath);
    if (iconify) {
      return (
        resolveIconifyIcon(iconify.collection, iconify.name) ?? NO_ICON
      );
    }

    const relativePath = normalizePackRelativePath(definition.iconPath);
    if (relativePath && context.resolveAssetUrl) {
      const url = context.resolveAssetUrl(relativePath);
      if (url) return { kind: "image", url };
    }
    return NO_ICON;
  }

  if (definition.fontCharacter) {
    return {
      kind: "glyph",
      character: decodeFontCharacter(definition.fontCharacter),
      fontFamily: context.resolveFontFamily?.(definition.fontId) ?? null,
      fontColor: definition.fontColor,
      fontSize: definition.fontSize,
    };
  }

  return NO_ICON;
}
