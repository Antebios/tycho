import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { createStore } from "solid-js/store";
import type {
  InstalledThemePack,
  PlatformThemeChangedEvent,
  PlatformThemeResult,
  PlatformThemeSummary,
} from "../../types/tauri.types";
import {
  BUILTIN_THEMES,
  DENSE_POWER_USER_THEME,
  MATTE_BLACK_THEME,
  TYCHO_LIGHT_THEME,
  getBuiltinTheme,
} from "../utils/builtinThemes";
import {
  THEME_TOKEN_CSS_PROPERTIES,
  resolveTheme,
  validateThemeDefinition,
  type ResolvedTheme,
  type ThemeDefinition,
  type ThemeSource,
} from "../utils/themeHelpers";
import { isTauriRuntime } from "../utils/tauri";
import { settingsStore } from "./settingsStore";

interface AppearanceRuntimeState {
  installedThemes: ThemeDefinition[];
  /** Color themes contributed by installed VS Code extensions (in-memory only). */
  extensionThemes: ThemeDefinition[];
  platformSources: PlatformThemeSummary[];
  externalTheme: PlatformThemeResult | null;
  activeThemeName: string;
  resolvedThemeId: string;
  syncing: boolean;
  error: string | null;
  systemAppearance: "dark" | "light";
}

/*
 * These must stay in sync with the `--font-ui` / `--font-mono` declarations in
 * src/App.css, because applying a theme inline-styles them onto <html> and
 * therefore wins over the stylesheet. The "Variable" families are the ones
 * Fontsource bundles locally; naming them first is what keeps Tycho rendering
 * correctly with no network.
 */
const DEFAULT_UI_FONT_STACK =
  '"Inter Variable", "Inter", "Segoe UI", sans-serif';
const DEFAULT_MONO_FONT_STACK =
  '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, "Cascadia Code", monospace';

const getSystemAppearance = (): "dark" | "light" =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";

const [state, setState] = createStore<AppearanceRuntimeState>({
  installedThemes: [],
  extensionThemes: [],
  platformSources: [],
  externalTheme: null,
  activeThemeName: DENSE_POWER_USER_THEME.name,
  resolvedThemeId: DENSE_POWER_USER_THEME.id,
  syncing: false,
  error: null,
  systemAppearance: getSystemAppearance(),
});

let mediaQuery: MediaQueryList | null = null;
let mediaQueryListener: ((event: MediaQueryListEvent) => void) | null = null;
let unlistenThemeChanged: UnlistenFn | null = null;
let watchedSource: ThemeSource | null = null;

function allThemes(): ThemeDefinition[] {
  return [...BUILTIN_THEMES, ...state.installedThemes, ...state.extensionThemes];
}

function selectedTychoTheme(): ThemeDefinition {
  return (
    allThemes().find(
      (theme) => theme.id === settingsStore.state.appearance.themeId,
    ) ?? DENSE_POWER_USER_THEME
  );
}

function systemTheme(): ThemeDefinition {
  return state.systemAppearance === "light"
    ? TYCHO_LIGHT_THEME
    : DENSE_POWER_USER_THEME;
}

function externalDefinition(result: PlatformThemeResult): ThemeDefinition {
  return {
    schemaVersion: 1,
    id: `omarchy-${
      result.activeThemeName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "active"
    }`,
    name: `Omarchy: ${result.activeThemeName}`,
    appearance: result.appearance,
    colors: result.colors,
  };
}

function resolveCurrentTheme(): ResolvedTheme {
  const source = settingsStore.state.appearance.source;
  if (source === "tycho") {
    const theme = selectedTychoTheme();
    const fallback =
      theme.appearance === "light" ? TYCHO_LIGHT_THEME : DENSE_POWER_USER_THEME;
    return resolveTheme(theme, fallback);
  }
  if (source === "omarchy" && state.externalTheme) {
    return resolveTheme(
      externalDefinition(state.externalTheme),
      DENSE_POWER_USER_THEME,
    );
  }
  return resolveTheme(systemTheme(), DENSE_POWER_USER_THEME);
}

function applyResolvedTheme(theme: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const [key, property] of Object.entries(THEME_TOKEN_CSS_PROPERTIES)) {
    root.style.setProperty(
      property,
      theme.colors[key as keyof typeof theme.colors],
    );
  }

  const appearance = settingsStore.state.appearance;
  root.style.colorScheme = theme.appearance;
  root.dataset.themeSource = appearance.source;
  root.dataset.themeId = theme.id;
  root.dataset.radius = appearance.radiusPreset;
  root.style.setProperty(
    "--font-ui",
    appearance.uiFontFamily || DEFAULT_UI_FONT_STACK,
  );
  root.style.setProperty(
    "--font-mono",
    appearance.monospaceFontFamily || DEFAULT_MONO_FONT_STACK,
  );
  setState({ activeThemeName: theme.name, resolvedThemeId: theme.id });
}

async function loadInstalledThemes(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const packs = await invoke<InstalledThemePack[]>("list_theme_packs");
    const definitions = packs
      .map((pack) =>
        validateThemeDefinition(
          pack.definition,
          DENSE_POWER_USER_THEME.colors as never,
        ),
      )
      .filter((result) => result.valid && result.definition)
      .map((result) => result.definition as ThemeDefinition)
      .filter((definition) => !getBuiltinTheme(definition.id));
    setState("installedThemes", definitions);
  } catch (error) {
    setState("error", `Could not load installed themes: ${String(error)}`);
  }
}

async function detectPlatformSources(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    setState(
      "platformSources",
      await invoke<PlatformThemeSummary[]>("get_platform_theme_sources"),
    );
  } catch (error) {
    setState("error", `Could not detect platform themes: ${String(error)}`);
  }
}

async function readOmarchyTheme(): Promise<void> {
  if (!isTauriRuntime()) return;
  setState({ syncing: true, error: null });
  try {
    const result = await invoke<PlatformThemeResult>("read_platform_theme", {
      source: "omarchy",
    });
    setState({ externalTheme: result, syncing: false, error: null });
  } catch (error) {
    // Retain a last valid in-session palette if one exists.
    setState({
      syncing: false,
      error: `Omarchy theme unavailable: ${String(error)}`,
    });
  }
}

async function stopWatcher(): Promise<void> {
  if (!isTauriRuntime() || watchedSource !== "omarchy") return;
  watchedSource = null;
  try {
    await invoke("stop_platform_theme_watcher");
  } catch {
    // Cleanup is best-effort during shutdown/source changes.
  }
}

export const appearanceStore = {
  state,

  themes: allThemes,

  isOmarchyAvailable(): boolean {
    return state.platformSources.some(
      (source) => source.source === "omarchy" && source.available,
    );
  },

  applyCurrent(): void {
    applyResolvedTheme(resolveCurrentTheme());
  },

  async initialize(): Promise<void> {
    if (typeof window !== "undefined" && window.matchMedia) {
      mediaQuery = window.matchMedia("(prefers-color-scheme: light)");
      mediaQueryListener = (event: MediaQueryListEvent) => {
        setState("systemAppearance", event.matches ? "light" : "dark");
        appearanceStore.applyCurrent();
      };
      mediaQuery.addEventListener("change", mediaQueryListener);
    }

    await Promise.all([loadInstalledThemes(), detectPlatformSources()]);
    if (isTauriRuntime()) {
      unlistenThemeChanged = await listen<PlatformThemeChangedEvent>(
        "platform-theme-changed",
        (event) => {
          if (event.payload.result) {
            setState({
              externalTheme: event.payload.result,
              error: null,
              syncing: false,
            });
          } else if (event.payload.error) {
            setState({ error: event.payload.error, syncing: false });
          }
          appearanceStore.applyCurrent();
        },
      );
    }
    await appearanceStore.syncSource(settingsStore.state.appearance.source);
    appearanceStore.applyCurrent();
  },

  async syncSource(source: ThemeSource): Promise<void> {
    if (source !== "omarchy") {
      await stopWatcher();
      appearanceStore.applyCurrent();
      return;
    }
    if (!appearanceStore.isOmarchyAvailable()) {
      setState("error", "Omarchy is not available; using the System fallback.");
      appearanceStore.applyCurrent();
      return;
    }
    await readOmarchyTheme();
    if (watchedSource !== "omarchy" && isTauriRuntime()) {
      try {
        await invoke("start_platform_theme_watcher", { source: "omarchy" });
        watchedSource = "omarchy";
      } catch (error) {
        setState(
          "error",
          `Could not watch Omarchy theme changes: ${String(error)}`,
        );
      }
    }
    appearanceStore.applyCurrent();
  },

  async refreshExternalSource(): Promise<void> {
    if (settingsStore.state.appearance.source === "omarchy") {
      await detectPlatformSources();
      await readOmarchyTheme();
      appearanceStore.applyCurrent();
    }
  },

  selectNextTychoTheme(): void {
    const themes = allThemes();
    const current = themes.findIndex(
      (theme) => theme.id === settingsStore.state.appearance.themeId,
    );
    const next = themes[(current + 1 + themes.length) % themes.length];
    settingsStore.setThemeSource("tycho");
    settingsStore.setThemeId(next.id);
    appearanceStore.applyCurrent();
  },

  async installTheme(json: string): Promise<void> {
    if (!isTauriRuntime())
      throw new Error("Theme installation is available in the desktop app.");
    await invoke("install_theme_pack", { json });
    await loadInstalledThemes();
    appearanceStore.applyCurrent();
  },

  async removeTheme(id: string): Promise<void> {
    if (!isTauriRuntime())
      throw new Error("Theme removal is available in the desktop app.");
    await invoke("remove_theme_pack", { id });
    if (settingsStore.state.appearance.themeId === id) {
      settingsStore.setThemeId(DENSE_POWER_USER_THEME.id);
    }
    await loadInstalledThemes();
    appearanceStore.applyCurrent();
  },

  /**
   * Replace the set of extension-contributed color themes. Called by the
   * extension store after (re)loading installed extensions; definitions are
   * kept in memory only and merged into `allThemes()` so they appear in the
   * theme picker. A duplicate id already provided by a built-in or installed
   * pack is skipped so extensions can never shadow first-party themes.
   */
  registerExtensionThemes(definitions: ThemeDefinition[]): void {
    const reserved = new Set([
      ...BUILTIN_THEMES.map((theme) => theme.id),
      ...state.installedThemes.map((theme) => theme.id),
    ]);
    const seen = new Set<string>();
    const accepted: ThemeDefinition[] = [];
    for (const definition of definitions) {
      if (reserved.has(definition.id) || seen.has(definition.id)) continue;
      seen.add(definition.id);
      accepted.push(definition);
    }
    setState("extensionThemes", accepted);
    appearanceStore.applyCurrent();
  },

  async dispose(): Promise<void> {
    await stopWatcher();
    unlistenThemeChanged?.();
    unlistenThemeChanged = null;
    if (mediaQuery && mediaQueryListener) {
      mediaQuery.removeEventListener("change", mediaQueryListener);
    }
    mediaQuery = null;
    mediaQueryListener = null;
  },
};

// Keep this export explicit for Settings previews and tests.
export { MATTE_BLACK_THEME };
