/**
 * Descriptors for Tycho's built-in icon themes.
 *
 * Each entry carries only an id and a label up front; the theme module itself —
 * manifest and icon data alike — is dynamically imported the first time the
 * theme is selected. That keeps both the association tables and the generated
 * icon subsets out of the entry chunk, so a user on Monochrome never downloads
 * the VSCode Icons artwork or its extension map.
 *
 * Ids and labels live here rather than in the theme modules so that reading the
 * list of available themes never pulls a manifest into memory.
 *
 * This module deliberately does not import `iconThemeStore`; registration lives
 * in `utils/builtinIconThemes.ts`. Keeping the descriptors store-free means a
 * settings picker, a licences screen, or a unit test can read them without
 * instantiating reactive state.
 */

import type { IconThemeLoadResult } from "../state/iconThemeStore";

export interface BuiltinIconThemeDescriptor {
  id: string;
  label: string;
  load: () => Promise<IconThemeLoadResult>;
}

export const BUILTIN_FILE_ICON_THEMES: readonly BuiltinIconThemeDescriptor[] = [
  {
    id: "monochrome",
    label: "Monochrome",
    load: () =>
      import("./monochrome").then((module) =>
        module.loadMonochromeFileIconTheme(),
      ),
  },
  {
    id: "vscode-icons",
    label: "VSCode Icons",
    load: () =>
      import("./vscodeIcons").then((module) =>
        module.loadVscodeIconsFileIconTheme(),
      ),
  },
  {
    id: "material-icon-theme",
    label: "Material Icon Theme",
    load: () =>
      import("./materialIconTheme").then((module) =>
        module.loadMaterialIconThemeFileIconTheme(),
      ),
  },
];

export const BUILTIN_PRODUCT_ICON_THEMES: readonly BuiltinIconThemeDescriptor[] =
  [
    {
      id: "codicons",
      label: "Codicons",
      load: () =>
        import("./codicons").then((module) =>
          module.loadCodiconProductIconTheme(),
        ),
    },
    {
      id: "fluent-color",
      label: "Fluent Color",
      load: () =>
        import("./fluentColor").then((module) =>
          module.loadFluentColorProductIconTheme(),
        ),
    },
  ];

/** Selected when no persisted preference exists, and after a settings reset. */
export const DEFAULT_FILE_ICON_THEME_ID = "monochrome";
export const DEFAULT_PRODUCT_ICON_THEME_ID = "codicons";
