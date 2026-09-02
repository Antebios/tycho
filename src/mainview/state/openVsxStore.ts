import { invoke } from "@tauri-apps/api/core";
import { createStore } from "solid-js/store";
import type {
  InstalledExtension,
  OpenVsxExtension,
  OpenVsxSearchPage,
} from "../../types/tauri.types";
import { isTauriRuntime } from "../utils/tauri";
import { settingsStore } from "./settingsStore";
import { extensionStore } from "./extensionStore";

export const OPEN_VSX_CATEGORIES = [
  "Themes",
  "Extension Packs",
  "Programming Languages",
  "Snippets",
  "Keymaps",
  "SCM Providers",
  "Debuggers",
  "Formatters",
  "Linters",
  "Testing",
] as const;

export type OpenVsxCategory = (typeof OPEN_VSX_CATEGORIES)[number];

interface OpenVsxState {
  query: string;
  category: OpenVsxCategory;
  results: OpenVsxExtension[];
  total: number;
  searching: boolean;
  installingId: string | null;
  installingMessage: string | null;
  error: string | null;
}

const [state, setState] = createStore<OpenVsxState>({
  query: "",
  category: "Themes",
  results: [],
  total: 0,
  searching: false,
  installingId: null,
  installingMessage: null,
  error: null,
});

let latestSearchRequest = 0;

function ensureEnabled(): void {
  if (!settingsStore.state.extensionRegistry.enabled) {
    throw new Error("Enable Open VSX browsing before searching for extensions.");
  }
  if (!isTauriRuntime()) {
    throw new Error("Open VSX browsing is available in the desktop app.");
  }
}

export const openVsxStore = {
  state,

  setCategory(category: OpenVsxCategory): void {
    setState({ category, results: [], total: 0, error: null });
  },

  async search(query: string): Promise<void> {
    const normalized = query.trim();
    const request = ++latestSearchRequest;
    setState({ query, searching: true, error: null });
    try {
      ensureEnabled();
      const page = await invoke<OpenVsxSearchPage>("search_open_vsx", {
        registryUrl: settingsStore.state.extensionRegistry.url,
        query: normalized,
        category: state.category,
      });
      if (request !== latestSearchRequest) return;
      setState({ results: page.extensions, total: page.total });
    } catch (error) {
      if (request === latestSearchRequest) {
        setState({ results: [], total: 0, error: String(error) });
      }
    } finally {
      if (request === latestSearchRequest) setState("searching", false);
    }
  },

  async install(extension: OpenVsxExtension): Promise<string[]> {
    try {
      ensureEnabled();
      const id = `${extension.namespace}.${extension.name}-${extension.version}`;
      setState({ installingId: id, installingMessage: "Downloading extension…", error: null });
      const installed = await invoke<InstalledExtension>("install_extension_from_open_vsx", {
        registryUrl: settingsStore.state.extensionRegistry.url,
        namespace: extension.namespace,
        name: extension.name,
        version: extension.version,
      });
      setState("installingMessage", "Registering themes…");
      await extensionStore.refresh();
      const applied = await extensionStore.applyContributions(installed);
      return applied;
    } catch (error) {
      setState("error", String(error));
      throw error;
    } finally {
      setState({ installingId: null, installingMessage: null });
    }
  },
};