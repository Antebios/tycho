import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { createStore } from "solid-js/store";
import type {
  ContributedColorTheme,
  ContributedIconTheme,
  InstalledExtension,
} from "../../types/tauri.types";
import type { ThemeDefinition } from "../utils/themeHelpers";
import {
  convertVsCodeColorTheme,
  slugifyThemeId,
} from "../utils/vscodeThemeAdapter";
import { isTauriRuntime } from "../utils/tauri";
import { appearanceStore } from "./appearanceStore";
import { settingsStore } from "./settingsStore";
import {
  availableFileIconThemes,
  availableProductIconThemes,
  clearExtensionIconThemeSources,
  iconThemeStore,
  NO_ICON_THEME_ID,
  registerFileIconThemeSource,
  registerProductIconThemeSource,
  type IconThemeLoadResult,
} from "./iconThemeStore";

interface ExtensionRuntimeState {
  installed: InstalledExtension[];
  loading: boolean;
  error: string | null;
}

const [state, setState] = createStore<ExtensionRuntimeState>({
  installed: [],
  loading: false,
  error: null,
});

/** Strip the Windows `\\?\` verbatim prefix so `convertFileSrc` scope matching works. */
function stripVerbatimPrefix(path: string): string {
  return path.startsWith("\\\\?\\") ? path.slice(4) : path;
}

/** Directory separator used by a filesystem path (backslash on Windows). */
function separatorFor(path: string): string {
  return path.includes("\\") ? "\\" : "/";
}

/** Join a base directory with a `./`- or `/`-style relative path, preserving the base separator. */
function joinPath(base: string, relative: string): string {
  const sep = separatorFor(base);
  const trimmedBase = base.replace(/[\\/]+$/, "");
  const segments = relative
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => segment.length > 0 && segment !== ".");
  return [trimmedBase, ...segments].join(sep);
}

/** Directory portion of a filesystem path. */
function dirnameOf(path: string): string {
  const index = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  return index >= 0 ? path.slice(0, index) : path;
}

/**
 * Path (relative to the extension directory) that `read_extension_file`
 * expects, derived from a contribution's manifest-relative `path`.
 */
function manifestRelative(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

/**
 * Convert every color theme an extension contributes into Tycho theme
 * definitions by reading and adapting each theme JSON document.
 */
async function collectColorThemes(
  extension: InstalledExtension,
  themes: ContributedColorTheme[],
): Promise<ThemeDefinition[]> {
  const definitions: ThemeDefinition[] = [];
  for (const theme of themes) {
    const relative = manifestRelative(theme.path);
    try {
      const contents = await invoke<string>("read_extension_file", {
        id: extension.id,
        path: relative,
      });
      const parsed: unknown = JSON.parse(contents);
      const definition = convertVsCodeColorTheme(parsed, {
        id: `${extension.name}-${theme.label}`,
        name: theme.label,
        uiTheme: theme.uiTheme,
      });
      if (definition) definitions.push(definition);
    } catch {
      // A single malformed theme should not abort the rest of the extension.
    }
  }
  return definitions;
}

/**
 * Build a lazy icon-theme loader that reads the theme JSON on demand and
 * resolves relative asset URLs through the Tauri asset protocol.
 */
function iconThemeLoader(
  extension: InstalledExtension,
  theme: ContributedIconTheme,
): () => Promise<IconThemeLoadResult> {
  const relative = manifestRelative(theme.path);
  const cleanLocation = stripVerbatimPrefix(extension.location);
  const themePath = joinPath(cleanLocation, relative);
  const themeDir = dirnameOf(themePath);
  return async () => {
    const contents = await invoke<string>("read_extension_file", {
      id: extension.id,
      path: relative,
    });
    const document: unknown = JSON.parse(contents);
    return {
      document,
      resolveAssetUrl: (assetRelative: string) =>
        convertFileSrc(joinPath(themeDir, assetRelative)),
    };
  };
}

/**
 * Register every icon and product-icon theme an extension contributes with the
 * icon theme store so they appear in the icon picker.
 */
function registerIconContributions(extension: InstalledExtension): void {
  for (const theme of extension.contributes.iconThemes) {
    registerFileIconThemeSource({
      id: slugifyThemeId(`${extension.name}-${theme.id}`),
      label: theme.label,
      packId: extension.id,
      load: iconThemeLoader(extension, theme),
    });
  }
  for (const theme of extension.contributes.productIconThemes) {
    registerProductIconThemeSource({
      id: slugifyThemeId(`${extension.name}-${theme.id}`),
      label: theme.label,
      packId: extension.id,
      load: iconThemeLoader(extension, theme),
    });
  }
}

/**
 * Dispatch every installed extension's declarative contributions into the
 * appearance and icon theme stores. Colour themes are aggregated and handed to
 * the appearance store in one call so it can atomically replace the set.
 */
async function dispatchContributions(
  extensions: InstalledExtension[],
): Promise<void> {
  const colorThemes: ThemeDefinition[] = [];
  clearExtensionIconThemeSources();
  for (const extension of extensions) {
    registerIconContributions(extension);
    if (extension.contributes.themes.length > 0) {
      colorThemes.push(
        ...(await collectColorThemes(extension, extension.contributes.themes)),
      );
    }
  }
  appearanceStore.registerExtensionThemes(colorThemes);

  if (
    settingsStore.state.iconTheme.fileIconThemeId !== NO_ICON_THEME_ID &&
    !availableFileIconThemes().some(
      (theme) => theme.id === settingsStore.state.iconTheme.fileIconThemeId,
    )
  ) {
    settingsStore.setFileIconTheme(NO_ICON_THEME_ID);
    await iconThemeStore.setFileIconTheme(NO_ICON_THEME_ID);
  }
  if (
    settingsStore.state.iconTheme.productIconThemeId !== NO_ICON_THEME_ID &&
    !availableProductIconThemes().some(
      (theme) => theme.id === settingsStore.state.iconTheme.productIconThemeId,
    )
  ) {
    settingsStore.setProductIconTheme(NO_ICON_THEME_ID);
    await iconThemeStore.setProductIconTheme(NO_ICON_THEME_ID);
  }
}

async function refresh(): Promise<InstalledExtension[]> {
  const installed = await invoke<InstalledExtension[]>("list_extensions");
  setState("installed", installed);
  await dispatchContributions(installed);
  return installed;
}

async function applyContributions(extension: InstalledExtension): Promise<string[]> {
  const applied: string[] = [];
  const colorTheme = extension.contributes.themes[0];
  if (colorTheme) {
    const themeId = slugifyThemeId(`${extension.name}-${colorTheme.label}`);
    const theme = appearanceStore.themes().find((candidate) => candidate.id === themeId);
    if (theme) {
      settingsStore.setThemeSource("tycho");
      settingsStore.setThemeId(theme.id);
      appearanceStore.applyCurrent();
      applied.push(`color theme ${theme.name}`);
    }
  }

  const fileIconTheme = extension.contributes.iconThemes[0];
  if (fileIconTheme) {
    const themeId = slugifyThemeId(`${extension.name}-${fileIconTheme.id}`);
    if (availableFileIconThemes().some((theme) => theme.id === themeId)) {
      settingsStore.setFileIconTheme(themeId);
      await iconThemeStore.setFileIconTheme(themeId);
      applied.push(`file icons ${fileIconTheme.label}`);
    }
  }

  const productIconTheme = extension.contributes.productIconThemes[0];
  if (productIconTheme) {
    const themeId = slugifyThemeId(`${extension.name}-${productIconTheme.id}`);
    if (availableProductIconThemes().some((theme) => theme.id === themeId)) {
      settingsStore.setProductIconTheme(themeId);
      await iconThemeStore.setProductIconTheme(themeId);
      applied.push(`product icons ${productIconTheme.label}`);
    }
  }

  return applied;
}

/** Encode raw bytes as base64 for the install IPC command. */
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export const extensionStore = {
  state,

  /** Reload installed extensions after another acquisition path completes. */
  async refresh(): Promise<InstalledExtension[]> {
    if (!isTauriRuntime()) return [];
    return refresh();
  },

  /** Load installed extensions and register their contributions. Safe in web mode (no-op). */
  async initialize(): Promise<void> {
    if (!isTauriRuntime()) return;
    setState({ loading: true, error: null });
    try {
      await refresh();
    } catch (error) {
      setState("error", `Could not load extensions: ${String(error)}`);
    } finally {
      setState("loading", false);
    }
  },

  /** Install a `.vsix` chosen through a file input, then apply its first themes. */
  async installFromVsixFile(file: File): Promise<string[]> {
    if (!isTauriRuntime())
      throw new Error("Extension installation is available in the desktop app.");
    setState({ loading: true, error: null });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const extension = await invoke<InstalledExtension>("install_extension_from_vsix", {
        contentBase64: bytesToBase64(bytes),
      });
      await refresh();
      return applyContributions(extension);
    } finally {
      setState("loading", false);
    }
  },

  /** Uninstall an extension by id, then refresh contributions. */
  async remove(id: string): Promise<void> {
    if (!isTauriRuntime())
      throw new Error("Extension removal is available in the desktop app.");
    setState({ loading: true, error: null });
    try {
      await invoke("remove_extension", { id });
      await refresh();
    } finally {
      setState("loading", false);
    }
  },

  /** Apply the first color/file/product theme supplied by a newly installed extension. */
  async applyContributions(extension: InstalledExtension): Promise<string[]> {
    return applyContributions(extension);
  },
};
