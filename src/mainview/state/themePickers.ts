import type { ThemeSource } from "../utils/themeHelpers";
import { appearanceStore } from "./appearanceStore";
import {
  availableFileIconThemes,
  availableProductIconThemes,
  NO_ICON_THEME_ID,
} from "./iconThemeStore";
import { quickPickState } from "./quickPickState";
import { settingsStore } from "./settingsStore";

/** Manage → Themes ▸ Color Theme… (Alpha UX R21): System, Omarchy, or a Tycho theme. */
export function openColorThemePicker(): void {
  const original = {
    source: settingsStore.state.appearance.source,
    themeId: settingsStore.state.appearance.themeId,
  };
  const apply = (id: string) => {
    if (id.startsWith("theme:")) {
      settingsStore.setThemeSource("tycho");
      settingsStore.setThemeId(id.slice("theme:".length));
    } else {
      settingsStore.setThemeSource(id.slice("source:".length) as ThemeSource);
    }
  };
  quickPickState.open({
    title: "Select Color Theme",
    items: [
      { id: "source:system", label: "System", detail: "Follows light or dark mode" },
      ...(appearanceStore.isOmarchyAvailable()
        ? [{ id: "source:omarchy", label: "Omarchy", detail: "Follows the Omarchy theme" }]
        : []),
      ...appearanceStore.themes().map((theme) => ({
        id: `theme:${theme.id}`,
        label: theme.name,
        detail: theme.appearance === "light" ? "Light" : "Dark",
      })),
    ],
    activeId:
      original.source === "tycho" ? `theme:${original.themeId}` : `source:${original.source}`,
    onPreview: apply,
    onAccept: apply,
    onCancel: () => {
      settingsStore.setThemeSource(original.source);
      settingsStore.setThemeId(original.themeId);
    },
  });
}

/** Manage → Themes ▸ File Icon Theme… or Product Icon Theme… (Alpha UX R21). */
export function openIconThemePicker(kind: "file" | "product"): void {
  const original =
    kind === "file"
      ? settingsStore.state.iconTheme.fileIconThemeId
      : settingsStore.state.iconTheme.productIconThemeId;
  const apply = (id: string) =>
    kind === "file" ? settingsStore.setFileIconTheme(id) : settingsStore.setProductIconTheme(id);
  const sources = kind === "file" ? availableFileIconThemes() : availableProductIconThemes();
  quickPickState.open({
    title: kind === "file" ? "Select File Icon Theme" : "Select Product Icon Theme",
    items: [
      { id: NO_ICON_THEME_ID, label: "None" },
      ...sources.map((source) => ({
        id: source.id,
        label: source.label,
        detail: source.packId ? "Extension" : "Built-in",
      })),
    ],
    activeId: original,
    onPreview: apply,
    onAccept: apply,
    onCancel: () => apply(original),
  });
}
