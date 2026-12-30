import { createMemo, createRoot } from "solid-js";
import { commandRegistry } from "./commandRegistry";
import { directoryTabsStore } from "./directoryTabsStore";
import { paneStore } from "./paneStore";
import { settingsStore } from "./settingsStore";
import { openFavoriteInFocusedPane } from "./tabCommands";
import { typeAheadState } from "./typeAheadState";
import { workspaceStore } from "./workspaceStore";
import {
  chordFromEvent,
  detectKeyPlatform,
  formatChord,
  normalizeChord,
  type KeyPlatform,
} from "../utils/keybindings/chords";
import { buildKeymap, chordsForCommand, resolveChord } from "../utils/keybindings/keymap";
import {
  CONSUMED_OUTSIDE_TEXT,
  CONSUMED_WEBVIEW_KEYS,
  KEYMAP_PRESETS,
  OUTSIDE_INPUTS,
  type KeymapPreset,
} from "../utils/keybindings/presets";
import { evaluateWhen, parseWhen, type WhenContext } from "../utils/keybindings/whenExpression";

// The keybinding service (ADR-030, Alpha UX R15): the one document-level
// keydown listener that turns chords into commands by context.

const platform: KeyPlatform = detectKeyPlatform();

const { preset, keymap } = createRoot(() => {
  const preset = createMemo<KeymapPreset>(
    () => KEYMAP_PRESETS[settingsStore.state.keymap] ?? KEYMAP_PRESETS.vscode,
  );
  const keymap = createMemo(() =>
    buildKeymap(preset().bindings, settingsStore.state.keybindingOverrides, platform),
  );
  return { preset, keymap };
});

const consumedChords = new Set(
  CONSUMED_WEBVIEW_KEYS.map((key) => normalizeChord(key, platform)).filter(Boolean),
);
const consumedOutsideText = new Set(
  CONSUMED_OUTSIDE_TEXT.map((key) => normalizeChord(key, platform)).filter(Boolean),
);
const hotlistCondition = parseWhen(OUTSIDE_INPUTS);

const TEXT_INPUT_TYPES = new Set([
  "",
  "text",
  "search",
  "url",
  "email",
  "password",
  "number",
  "tel",
  "date",
  "datetime-local",
  "month",
  "time",
  "week",
]);

const CONTROL_SELECTOR =
  "button, a[href], select, summary, [role='button'], [role='tab'], [role='checkbox'], [role='radio'], [role='switch']";
const POPUP_SELECTOR =
  "[role='dialog'], [role='alertdialog'], [role='menu'], [role='menubar'], [role='listbox']";
const TYPE_AHEAD_RESET_KEYS = new Set([
  "Escape",
  "ArrowDown",
  "ArrowUp",
  "Home",
  "End",
  "Enter",
  "Delete",
  "F2",
  "Tab",
]);

function isTextField(element: Element | null): boolean {
  if (!element) return false;
  if (element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLInputElement) return TEXT_INPUT_TYPES.has(element.type);
  return (element as HTMLElement).isContentEditable === true;
}

function modalIsOpen(): boolean {
  return Array.from(document.querySelectorAll('[aria-modal="true"]')).some(
    (element) => element.getClientRects().length > 0,
  );
}

function focusedPaneIsTree(): boolean {
  const secondary =
    paneStore.state.orientation !== "single" && paneStore.state.focusedPane === "secondary";
  const mode = secondary
    ? paneStore.getSecondaryTabs().getActiveViewMode()
    : directoryTabsStore.getActiveViewMode();
  return mode === "tree";
}

/** Context keys for a keydown aimed at `target` (ADR-030 decision 2). */
export function keyContext(target: Element | null): WhenContext & { pane: "primary" | "secondary" } {
  const terminalFocus = Boolean(target?.closest(".xterm"));
  const textInputFocus = !terminalFocus && isTextField(target);
  const dialogOpen = modalIsOpen() || Boolean(target?.closest(POPUP_SELECTOR));
  // The Pane Action Bar sits between the panes but belongs to neither list.
  const inLister =
    Boolean(target?.closest(".file-list-container")) && !target?.closest(".pane-action-bar");
  const paneElement = target?.closest<HTMLElement>("[data-pane]");
  const splitView = paneStore.state.orientation !== "single";
  const pane: "primary" | "secondary" = inLister
    ? paneElement?.dataset.pane === "secondary" && splitView
      ? "secondary"
      : "primary"
    : splitView && paneStore.state.focusedPane === "secondary"
      ? "secondary"
      : "primary";
  return {
    terminalFocus,
    textInputFocus,
    inputFocus: terminalFocus || textInputFocus,
    dialogOpen,
    listFocus: inLister && !terminalFocus && !textInputFocus && !dialogOpen,
    controlFocus: Boolean(target?.closest(CONTROL_SELECTOR)),
    paneFocus: pane,
    pane,
    splitView,
    treeView: focusedPaneIsTree(),
  };
}

function hotlistPath(chord: string, context: WhenContext): string | null {
  if (!chord.startsWith("Ctrl+Alt+") || !evaluateWhen(hotlistCondition, context)) return null;
  const favorite = workspaceStore.state.favorites.find(
    (entry) => entry.hotkey && normalizeChord(entry.hotkey, platform) === chord,
  );
  return favorite?.path ?? null;
}

/** Type-ahead (hover or list focus) for keys no binding claimed. */
function feedTypeAhead(event: KeyboardEvent, context: ReturnType<typeof keyContext>): void {
  if (context.inputFocus || context.dialogOpen) return;
  if (TYPE_AHEAD_RESET_KEYS.has(event.key) || event.ctrlKey || event.metaKey) {
    typeAheadState.reset();
    return;
  }
  if (event.altKey || event.key.length !== 1) return;
  if (context.listFocus) typeAheadState.setHoveredPane(context.pane);
  if (typeAheadState.state.hoveredPane) typeAheadState.append(event.key);
}

function handleKeyDown(event: KeyboardEvent): void {
  // Menus, pickers, and recorders that handle a key at the window level win.
  if (event.defaultPrevented) return;
  const target = event.target instanceof Element ? event.target : document.activeElement;
  const context = keyContext(target);
  const chord = chordFromEvent(event);
  const binding = chord ? resolveChord(keymap(), chord, context) : undefined;
  const claim = () => {
    event.preventDefault();
    // xterm ignores preventDefault, so only stopping the event keeps the
    // shell from also receiving a chord Tycho handled.
    if (context.terminalFocus) event.stopPropagation();
    typeAheadState.reset();
  };
  if (binding) {
    claim();
    if (context.listFocus && paneStore.state.focusedPane !== context.pane) {
      paneStore.setFocusedPane(context.pane);
    }
    commandRegistry.execute(binding.command);
    return;
  }
  const favoritePath = chord ? hotlistPath(chord, context) : null;
  if (favoritePath) {
    claim();
    openFavoriteInFocusedPane(favoritePath);
    return;
  }
  if (!event.isComposing && event.key !== "Process") feedTypeAhead(event, context);
  if (chord && (consumedChords.has(chord) || (consumedOutsideText.has(chord) && !context.textInputFocus))) {
    // Stops the webview's reload, print, or find; the terminal still gets the key.
    event.preventDefault();
  }
}

export const keybindingService = {
  platform,
  preset,
  keymap,

  /** The label menus and tooltips show for a command, e.g. "Ctrl+Shift+P". */
  labelFor(commandId: string): string | undefined {
    const chord = chordsForCommand(keymap(), commandId)[0];
    return chord ? formatChord(chord, platform) : undefined;
  },

  /** Every chord bound to a command, as display labels. */
  labelsFor(commandId: string): string[] {
    return chordsForCommand(keymap(), commandId).map((chord) => formatChord(chord, platform));
  },

  /** Installs the document listener; returns its cleanup. */
  install(): () => void {
    commandRegistry.setKeybindingLabelProvider((id) => keybindingService.labelFor(id));
    // Capture on the document runs after window-level menu and picker
    // handlers, which take precedence, and before the focused element.
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  },
};
