import { For, Show, createEffect, createSignal, on } from "solid-js";
import { applyComparisonSettings, availableLevel, comparisonLevel } from "../state/fileComparisonStore";
import { settingsStore } from "../state/settingsStore";
import { workspaceStore } from "../state/workspaceStore";
import {
  comparisonActionIds, comparisonActions, defaultComparisonSettings, needsViewer,
  MAX_TEXT_FILE_KIB, MAX_TEXT_LINES, validTextLimit,
  normalizeComparisonSettings, visibleComparisonActions, type ComparisonAction, type ComparisonSettings as Preferences,
} from "../utils/comparisonActions";
import { ProductIcon } from "./ProductIcon";
import { Select, type SelectOption } from "./Select";

export function ComparisonSettings() {
  const saved = () => normalizeComparisonSettings(settingsStore.state.comparison);
  const [draft, setDraft] = createSignal(saved());
  const [reset, setReset] = createSignal(false);
  const restore = () => {
    setDraft(saved());
    setReset(false);
  };
  createEffect(on(workspaceStore.getActiveProfileName, restore, { defer: true }));
  const level = () => comparisonLevel(draft().level);
  const invalidLimits = () => level() === "full" && (!validTextLimit(draft().textFileKiB, MAX_TEXT_FILE_KIB)
    || !validTextLimit(draft().textLines, MAX_TEXT_LINES));
  const update = (changes: Partial<Preferences>) => setDraft(value => ({ ...value, ...changes }));
  const field = (
    key: "level" | "placement" | "layout" | "defaultAction" | "memory",
    label: string,
    options: SelectOption[],
  ) => (
    <div class="settings-dialog-field">
      <span>{label}</span>
      <Select ariaLabel={label} value={draft()[key]} options={options} disabled={key === "placement" && level() === "light"}
        onChange={value => setDraft(normalizeComparisonSettings({ ...draft(), [key]: value }))} />
    </div>
  );
  const ordered = () => [...draft().pins, ...comparisonActionIds.filter(id => !draft().pins.includes(id))]
    .filter(id => level() !== "light" || !needsViewer(id));
  const toggle = (id: ComparisonAction) => {
    const pins = draft().pins;
    update({ pins: pins.includes(id) ? pins.filter(pin => pin !== id) : [...pins, id] });
  };
  const move = (index: number, by: -1 | 1) => {
    const pins = [...draft().pins];
    const at = pins.indexOf(ordered()[index]);
    const target = pins.indexOf(ordered()[index + by]);
    [pins[at], pins[target]] = [pins[target], pins[at]];
    update({ pins });
  };
  const preview = () => visibleComparisonActions(draft().pins, level() !== "light");

  return (
    <section class="settings-dialog-section">
      <h3 class="settings-dialog-section-title">Comparison</h3>
      <div class="flex max-w-2xl flex-col gap-3">
        {field("level", "CompareCraft integration", [
          { value: "recommended", label: "Use recommended" },
          { value: "light", label: "Light — exact byte check" },
          { value: "standard", label: "Standard — read-only viewer", disabled: availableLevel === "light" },
          { value: "full", label: "Full — tabbed workbench (preview)", disabled: availableLevel === "light" },
        ])}
        <p class="settings-dialog-hint">
          {level() === "light" ? "Active: Light. Files are checked byte for byte." : level() === "full"
            ? "Active: Full. Open CompareCraft from the Activity Bar or start a comparison. Close its workspace tab with ×. Separate windows use the simplified viewer."
            : "Active: Standard. Compare text, bytes, tables and pictures, or view a patch."}
          {" "}Recommended uses {availableLevel === "light" ? "Light" : "Standard"}. Changing levels closes open comparisons.
          <Show when={draft().level !== "recommended" && draft().level !== level()}>
            {" "}Your preferred level is retained but unavailable in this build.
          </Show>
        </p>
        <Show when={level() === "full"}>
          <label class="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft().desktopFirst}
              onChange={event => update({ desktopFirst: event.currentTarget.checked })} />
            Open new docked comparisons in CompareCraft desktop
          </label>
          <div class="settings-dialog-field-grid">
            <label class="settings-dialog-field">
              <span>Full text file size (KiB)</span>
              <input type="number" min="1" max={MAX_TEXT_FILE_KIB} step="1" value={draft().textFileKiB}
                onInput={event => update({ textFileKiB: event.currentTarget.valueAsNumber })} />
            </label>
            <label class="settings-dialog-field">
              <span>Full text lines per file</span>
              <input type="number" min="1" max={MAX_TEXT_LINES} step="1" value={draft().textLines}
                onInput={event => update({ textLines: event.currentTarget.valueAsNumber })} />
            </label>
          </div>
          <p class="settings-dialog-hint" role={invalidLimits() ? "alert" : undefined}>
            Use whole numbers: 1–8,192 KiB (8 MiB) and 1–100,000 lines per file.
            Larger limits use more memory. Apply, then retry or reload the comparison.
          </p>
        </Show>
        {field("placement", "Open comparisons in", [
          { value: "inside", label: "Inside Tycho" },
          { value: "separate", label: "Separate window" },
          { value: "remember", label: "Remember last location" },
        ])}
        <p class="settings-dialog-hint">
          {level() === "light" ? "Light checks bytes without opening a viewer." :
            "Applies to the next new viewer. Pop Out and Dock Back move an open comparison."}
        </p>
        {field("defaultAction", "Default comparison", [
          { value: "smart", label: "Smart" }, { value: "files", label: "Files" },
          { value: "folders", label: "Folders" }, { value: "quick", label: "Quick Compare" },
          { value: "remember", label: "Remember last comparison" },
        ])}
        <Show when={draft().defaultAction === "remember"}>
          {field("memory", "Remember for", [
            { value: "session", label: "This session" }, { value: "profile", label: "Across restarts" },
          ])}
        </Show>
        <p class="settings-dialog-hint">
          Smart tries one file per pane, two in the focused pane, then a same-name match.
          Otherwise it compares the open folders. Only successful modes are remembered, never paths.
        </p>
        {field("layout", "Compare controls", [
          { value: "split", label: "Split button" }, { value: "group", label: "Compact group" },
        ])}
        <Show when={draft().layout === "group"}>
          <label class="settings-dialog-checkbox">
            <input type="checkbox" checked={draft().labels}
              onChange={event => update({ labels: event.currentTarget.checked })} />
            Show labels next to icons
          </label>
        </Show>
        <div class="flex flex-wrap items-center gap-2 rounded border border-current/20 p-2 text-xs" aria-label="Comparison preview">
          <span>Preview:</span>
          <Show when={draft().layout === "group"} fallback={<span>Compare</span>}>
            <For each={preview()}>{id => (
              <span class="inline-flex items-center gap-1" title={comparisonActions[id].label}>
                <ProductIcon icon={comparisonActions[id].icon} />
                {draft().labels && comparisonActions[id].short}
              </span>
            )}</For>
          </Show>
          <ProductIcon icon="chevron-down" />
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="settings-dialog-secondary-button" disabled={invalidLimits()} onClick={() => {
            applyComparisonSettings(draft(), reset());
            restore();
          }}>Apply</button>
          <button type="button" class="settings-dialog-secondary-button" onClick={restore}>Cancel</button>
          <button type="button" class="settings-dialog-secondary-button" onClick={() => {
            const { level, placement, lastPlacement, desktopFirst } = draft();
            setDraft({ ...defaultComparisonSettings(), level, placement, lastPlacement, desktopFirst });
            setReset(true);
          }}>Reset controls</button>
        </div>
        <Show when={draft().layout === "group"}>
          <p class="settings-dialog-hint">Pin actions in the toolbar. Unpinned actions stay in the menu.</p>
          <For each={ordered()}>{(id, index) => {
            const label = comparisonActions[id].label;
            const pinned = () => draft().pins.includes(id);
            return (
              <div class="flex items-center gap-2">
                <label class="settings-dialog-checkbox min-w-0 flex-1">
                  <input type="checkbox" checked={pinned()} onChange={() => toggle(id)} />
                  {label}
                </label>
                <For each={[-1, 1] as const}>{by => (
                  <button type="button" class="settings-dialog-icon-btn"
                    aria-label={`Move ${label} ${by === -1 ? "up" : "down"}`}
                    disabled={!pinned() || !draft().pins.includes(ordered()[index() + by])}
                    onClick={() => move(index(), by)}>
                    <ProductIcon icon={by === -1 ? "arrow-up" : "arrow-down"} />
                  </button>
                )}</For>
              </div>
            );
          }}</For>
        </Show>
      </div>
    </section>
  );
}
