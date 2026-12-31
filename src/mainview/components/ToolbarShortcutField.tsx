import { Show, createSignal } from "solid-js";
import { chordFromEvent, detectKeyPlatform, formatChord } from "../utils/keybindings/chords";
import { chordWarnings } from "../utils/keybindings/keybindingEditing";
import type { MainToolbarButtonItem } from "../utils/mainToolbarConfigHelpers";
import { isToolbarShortcut } from "../utils/toolbarShortcuts";

export function ToolbarShortcutField(props: {
  item: MainToolbarButtonItem;
  onChange: (item: MainToolbarButtonItem) => void;
}) {
  const platform = detectKeyPlatform();
  const [recording, setRecording] = createSignal(false);
  let input!: HTMLInputElement;
  let record!: HTMLButtonElement;

  function capture(event: KeyboardEvent) {
    if (event.key === "Tab" && !event.ctrlKey && !event.altKey && !event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    if (event.key === "Escape") {
      record.focus();
      return;
    }
    const shortcut = chordFromEvent(event);
    if (!shortcut || !isToolbarShortcut(shortcut)) return;
    record.focus();
    props.onChange({ ...props.item, shortcut });
  }

  return (
    <div class="settings-dialog-field">
      <span>Keyboard shortcut</span>
      <div class="toolbar-controls">
        <input
          ref={input}
          data-toolbar-shortcut-recorder
          aria-label="Toolbar shortcut"
          readOnly
          tabIndex={-1}
          value={recording() || !props.item.shortcut ? "" : formatChord(props.item.shortcut, platform)}
          placeholder={recording() ? "Press shortcut…" : "Not assigned"}
          onFocus={() => setRecording(true)}
          onBlur={() => setRecording(false)}
          onKeyDown={capture}
        />
        <button
          ref={record}
          type="button"
          class="settings-dialog-secondary-button"
          onClick={() => input.focus()}
        >
          Record shortcut
        </button>
        <button
          type="button"
          class="settings-dialog-secondary-button"
          disabled={!props.item.shortcut}
          onClick={() => {
            const { shortcut: _shortcut, ...item } = props.item;
            props.onChange(item);
            record.focus();
          }}
        >
          Clear shortcut
        </button>
      </div>
      <span class="settings-dialog-hint" aria-live="polite">
        <Show
          when={recording()}
          fallback={
            <>
              Runs the primary action even when the toolbar is hidden.{" "}
              {props.item.shortcut && chordWarnings(props.item.shortcut, platform).join(" ")}
            </>
          }
        >
          Use Ctrl, Alt, {platform === "macos" ? "Cmd" : "Meta"} or a function key. Esc cancels.
        </Show>
      </span>
    </div>
  );
}
