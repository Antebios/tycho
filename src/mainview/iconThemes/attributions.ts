/**
 * Licence notices for the icon artwork Tycho ships.
 *
 * Kept separate from the theme registry so a licences screen — or a test — can
 * read it without pulling in `iconThemeStore` and its reactive state.
 *
 * Codicon is CC BY 4.0, which requires attribution wherever the icons are
 * redistributed. The MIT sets require their notices too. The generated subsets
 * under `generated/` carry the same metadata in their `info` block; this list is
 * what a user-facing surface renders.
 */

export interface IconAttribution {
  /** Built-in theme ids that ship this collection. */
  themeIds: readonly string[];
  collection: string;
  author: string;
  license: string;
  url: string;
}

export const BUILTIN_ICON_ATTRIBUTIONS: readonly IconAttribution[] = [
  {
    themeIds: ["monochrome", "codicons", "fluent-color"],
    collection: "Codicons",
    author: "Microsoft Corporation",
    license: "CC-BY-4.0",
    url: "https://github.com/microsoft/vscode-codicons",
  },
  {
    themeIds: ["fluent-color"],
    collection: "Fluent UI System Color Icons",
    author: "Microsoft Corporation",
    license: "MIT",
    url: "https://github.com/microsoft/fluentui-system-icons",
  },
  {
    themeIds: ["vscode-icons"],
    collection: "VSCode Icons",
    author: "Roberto Huertas",
    license: "MIT",
    url: "https://github.com/vscode-icons/vscode-icons",
  },
  {
    themeIds: ["material-icon-theme"],
    collection: "Material Icon Theme",
    author: "Material Extensions",
    license: "MIT",
    url: "https://github.com/material-extensions/vscode-material-icon-theme",
  },
];
