import { For, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { keybindingService } from "../state/keybindingService";
import { paneStore } from "../state/paneStore";
import { formatChord, normalizeChord } from "../utils/keybindings/chords";
import { resolveChord } from "../utils/keybindings/keymap";

/** Short names that fit a function-key cell (render 04). */
const SHORT_LABELS: Record<string, string> = {
  "view.openCommandPalette": "Commands",
  "help.userManual": "Help",
  "edit.rename": "Rename",
  "file.view": "View",
  "file.openWith": "Open With",
  "file.edit": "Edit",
  "file.newFile": "New File",
  "file.refresh": "Refresh",
  "edit.copyTo": "Copy",
  "edit.duplicate": "Copy Here",
  "edit.moveTo": "Move",
  "view.focusOtherPane": "Other Pane",
  "file.newFolder": "New Folder",
  "edit.delete": "Delete",
  "edit.deletePermanently": "Delete Permanently",
  "terminal.openHere": "Terminal",
  "view.swapPanes": "Swap",
};

/**
 * Optional strip above the status bar (ADR-030 decision 6; render 04). It
 * names what each key does in the file list, shows the Shift layer while
 * Shift is held, and runs the same command when clicked.
 */
export function FunctionKeyBar(): JSX.Element {
  const [shiftHeld, setShiftHeld] = createSignal(false);

  onMount(() => {
    const track = (event: KeyboardEvent) => setShiftHeld(event.shiftKey);
    const release = () => setShiftHeld(false);
    window.addEventListener("keydown", track, true);
    window.addEventListener("keyup", track, true);
    window.addEventListener("blur", release);
    onCleanup(() => {
      window.removeEventListener("keydown", track, true);
      window.removeEventListener("keyup", track, true);
      window.removeEventListener("blur", release);
    });
  });

  const keys = () => {
    const preset = keybindingService.preset();
    return shiftHeld() ? preset.functionKeysShift : preset.functionKeys;
  };

  /** The command a key runs with focus in the focused pane's file list. */
  const commandFor = (key: string) => {
    const chord = normalizeChord(key, keybindingService.platform);
    if (!chord) return undefined;
    const splitView = paneStore.state.orientation !== "single";
    const binding = resolveChord(keybindingService.keymap(), chord, {
      listFocus: true,
      splitView,
      paneFocus: splitView ? paneStore.state.focusedPane : "primary",
    });
    return binding ? commandRegistry.get(binding.command) : undefined;
  };

  return (
    <div class="function-key-bar" role="toolbar" aria-label="Function keys">
      <For each={keys()}>
        {(key) => {
          const command = () => commandFor(key);
          const label = () => {
            const current = command();
            return current ? (SHORT_LABELS[current.id] ?? current.label) : "—";
          };
          const chordLabel = () => {
            const chord = normalizeChord(key, keybindingService.platform);
            return chord ? formatChord(chord, keybindingService.platform) : key;
          };
          return (
            <button
              type="button"
              class="function-key-bar-key"
              disabled={!command() || command()?.when?.() === false}
              title={command()?.label}
              aria-label={command() ? `${chordLabel()}: ${command()!.label}` : `${chordLabel()}: unassigned`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                const current = command();
                if (current) commandRegistry.execute(current.id);
              }}
            >
              <kbd>{chordLabel()}</kbd>
              <span>{label()}</span>
            </button>
          );
        }}
      </For>
    </div>
  );
}
