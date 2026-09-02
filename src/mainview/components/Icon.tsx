import DOMPurify from "dompurify";
import { Show, createMemo, type JSX } from "solid-js";
import {
  uniquifyIconBody,
  type ResolvedIcon,
} from "../utils/iconAssetResolver";

/**
 * Renders a `ResolvedIcon`, whatever its source.
 *
 * All four shapes exist for a reason:
 *   - `svg`   — bundled Iconify data, the common case
 *   - `image` — an `.svg` / `.png` file inside an imported pack
 *   - `glyph` — a WOFF character; VS Code product icon themes are glyph-only,
 *               so this path cannot be dropped even though Tycho's built-ins
 *               do not use it
 *   - `none`  — the "None" theme, and any unresolved association
 */

export interface IconProps {
  icon: ResolvedIcon;
  /** Rendered box in px. Icons are square by convention. */
  size?: number;
  class?: string;
  /**
   * Accessible name. Omit for decorative icons that sit beside a text label —
   * they are marked `aria-hidden` so screen readers do not announce twice.
   */
  label?: string;
}

const DEFAULT_ICON_SIZE = 16;

/*
 * Sanitising the same markup for every row of a large directory is wasted work,
 * so results are memoised by body. Bounded because file icon themes can carry
 * thousands of distinct definitions and this must not become a leak.
 */
const SANITIZE_CACHE_LIMIT = 512;
const sanitizeCache = new Map<string, string>();

function sanitizeIconBody(body: string): string {
  const cached = sanitizeCache.get(body);
  if (cached !== undefined) return cached;

  const clean = DOMPurify.sanitize(body, {
    USE_PROFILES: { svg: true, svgFilters: true },
    IN_PLACE: false,
  });

  if (sanitizeCache.size >= SANITIZE_CACHE_LIMIT) sanitizeCache.clear();
  sanitizeCache.set(body, clean);
  return clean;
}

export function Icon(props: IconProps): JSX.Element {
  const size = () => props.size ?? DEFAULT_ICON_SIZE;

  const rootClass = () =>
    ["tycho-icon", props.class].filter(Boolean).join(" ");

  const ariaProps = (): Record<string, string> =>
    props.label
      ? { role: "img", "aria-label": props.label }
      : { "aria-hidden": "true" };

  const svgBody = createMemo(() => {
    const icon = props.icon;
    if (icon.kind !== "svg") return "";
    /*
     * Bundled collections are compiled into the app, so they are trusted and
     * skip the sanitiser. Anything from an imported pack is attacker-controlled
     * markup heading for innerHTML and must not be.
     */
    const body = icon.trusted ? icon.body : sanitizeIconBody(icon.body);
    return uniquifyIconBody(body);
  });

  return (
    <Show when={props.icon.kind !== "none"}>
      <Show when={props.icon.kind === "svg" && props.icon}>
        {(icon) => (
          <svg
            class={rootClass()}
            /*
             * Palette sets such as vscode-icons carry their own fills; forcing
             * currentColor on them would flatten every file icon to one shade.
             * Monochrome sets must inherit it to follow the colour theme. CSS
             * keys off this attribute rather than the class list so a consumer
             * restyling `.tycho-icon` cannot accidentally break it.
             */
            data-icon-color={icon().palette ? "palette" : "mono"}
            viewBox={icon().viewBox}
            /*
             * Height drives the box and width follows the artwork's own ratio.
             * Forcing both to `size` would squash the non-square icons that
             * appear in real file icon themes.
             */
            height={size()}
            width={Math.round((size() * icon().width) / icon().height)}
            // eslint-disable-next-line solid/no-innerhtml -- trusted build-time data, or DOMPurify-sanitized above
            innerHTML={svgBody()}
            {...ariaProps()}
          />
        )}
      </Show>

      <Show when={props.icon.kind === "image" && props.icon}>
        {(icon) => (
          <img
            class={rootClass()}
            data-icon-color="palette"
            src={icon().url}
            width={size()}
            height={size()}
            alt={props.label ?? ""}
            {...(props.label ? {} : { "aria-hidden": "true" })}
          />
        )}
      </Show>

      <Show when={props.icon.kind === "glyph" && props.icon}>
        {(icon) => (
          <span
            class={rootClass()}
            data-icon-color={icon().fontColor ? "palette" : "mono"}
            style={{
              "font-family": icon().fontFamily ?? "inherit",
              "font-size": icon().fontSize ?? `${size()}px`,
              color: icon().fontColor ?? undefined,
              width: `${size()}px`,
              height: `${size()}px`,
              "line-height": `${size()}px`,
            }}
            {...ariaProps()}
          >
            {icon().character}
          </span>
        )}
      </Show>
    </Show>
  );
}
