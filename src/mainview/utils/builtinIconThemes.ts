/**
 * Registers Tycho's built-in icon themes with the icon theme store.
 *
 * Call `registerBuiltinIconThemes()` once during startup, before any UI reads
 * from the store. Registration is cheap: each theme contributes only its id and
 * label up front, and its manifest plus icon data are dynamically imported the
 * first time the theme is actually selected. That keeps the generated icon
 * subsets out of the initial bundle — a user on Monochrome never downloads the
 * VSCode Icons artwork.
 *
 * The theme list itself lives in `../iconThemes`, which is store-free so that
 * tests and settings UI can read it without instantiating reactive state.
 *
 * The store already provides a built-in "None" entry, so no theme here needs to
 * represent the no-icons case.
 */

import {
  registerFileIconThemeSource,
  registerProductIconThemeSource,
  setFileIconTheme,
  setProductIconTheme,
} from "../state/iconThemeStore";
import {
  BUILTIN_FILE_ICON_THEMES,
  BUILTIN_PRODUCT_ICON_THEMES,
} from "../iconThemes";
import { settingsStore } from "../state/settingsStore";

export {
  DEFAULT_FILE_ICON_THEME_ID,
  DEFAULT_PRODUCT_ICON_THEME_ID,
} from "../iconThemes";

let registered = false;

export function registerBuiltinIconThemes(): void {
  // Idempotent so tests and hot reloads can call it freely.
  if (registered) return;
  registered = true;

  for (const theme of BUILTIN_FILE_ICON_THEMES) {
    registerFileIconThemeSource(theme);
  }
  for (const theme of BUILTIN_PRODUCT_ICON_THEMES) {
    registerProductIconThemeSource(theme);
  }
}

/**
 * Registers the built-ins and selects the persisted icon themes.
 *
 * The store starts on "None", and since Phase 3 every icon in the app renders
 * through a theme — so without this the chrome and file rows would come up
 * blank. The selection comes from persisted settings (icon-theming Phase 4);
 * a fresh install or a pre-v10 snapshot normalizes to the Monochrome / Codicons
 * built-in ids, so existing users see no visual change.
 *
 * Returns the promise so startup code can await first paint if it wants to;
 * callers that don't care can ignore it, because every icon repaints off the
 * store's `revision` once the themes land.
 */
export function initializeIconThemes(): Promise<void> {
  registerBuiltinIconThemes();
  const { fileIconThemeId, productIconThemeId } = settingsStore.state.iconTheme;
  return Promise.all([
    setFileIconTheme(fileIconThemeId),
    setProductIconTheme(productIconThemeId),
  ]).then(() => undefined);
}

/** Test seam; pairs with `resetIconThemeStore`. */
export function resetBuiltinIconThemeRegistration(): void {
  registered = false;
}
