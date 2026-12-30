import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { keybindingService } from "../state/keybindingService";
import { keyboardShortcutsDialogState } from "../state/keyboardShortcutsDialogState";
import { settingsStore } from "../state/settingsStore";
import { chordFromEvent, formatChord } from "../utils/keybindings/chords";
import {
  assignChord,
  chordWarnings,
  conflictsFor,
  isReservedChord,
  removeBinding,
  resetCommand,
} from "../utils/keybindings/keybindingEditing";
import { bindingsForCommand, type ResolvedBinding } from "../utils/keybindings/keymap";
import { OUTSIDE_INPUTS } from "../utils/keybindings/presets";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";

interface Editing {
  command: string;
  /** The chord being replaced; absent when adding one. */
  previous?: ResolvedBinding;
}

/**
 * Keyboard Shortcuts (ADR-030 decision 5; Alpha UX R15): every command with
 * its effective shortcuts. Shortcuts can be recorded, removed, and reset;
 * conflicts and platform warnings show before saving. Overrides are stored
 * per profile.
 */
export function KeyboardShortcutsDialog(): JSX.Element {
  const platform = keybindingService.platform;
  const [query, setQuery] = createSignal("");
  const [editing, setEditing] = createSignal<Editing | null>(null);
  const [recording, setRecording] = createSignal(false);
  const [captured, setCaptured] = createSignal<string | null>(null);

  const overrides = () => settingsStore.state.keybindingOverrides;
  const label = (chord: string) => formatChord(chord, platform);

  const rows = createMemo(() => {
    const keymap = keybindingService.keymap();
    const needle = query().trim().toLowerCase();
    return commandRegistry
      .commands()
      .map((command) => ({ command, bindings: bindingsForCommand(keymap, command.id) }))
      .filter(({ command, bindings }) => {
        if (!needle) return true;
        return [command.label, command.category, command.id, ...bindings.map((b) => label(b.chord))]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      })
      .sort(
        (left, right) =>
          left.command.category.localeCompare(right.command.category) ||
          left.command.label.localeCompare(right.command.label),
      );
  });

  const customized = (commandId: string) =>
    overrides().some((override) => override.command === commandId);

  const startEditing = (command: string, previous?: ResolvedBinding) => {
    setEditing({ command, previous });
    setCaptured(null);
    setRecording(true);
  };

  const stopEditing = () => {
    setEditing(null);
    setRecording(false);
    setCaptured(null);
  };

  /** The condition a new chord inherits: the replaced one's, else the command's first. */
  const conditionFor = (current: Editing) =>
    current.previous?.when ??
    bindingsForCommand(keybindingService.keymap(), current.command)[0]?.when ??
    OUTSIDE_INPUTS;

  const review = createMemo(() => {
    const current = editing();
    const chord = captured();
    if (!current || !chord) return null;
    const when = conditionFor(current);
    return {
      chord,
      reserved: isReservedChord(chord, platform),
      warnings: chordWarnings(chord, platform),
      conflicts: conflictsFor(keybindingService.keymap(), chord, when, current.command)
        .map((binding) => commandRegistry.get(binding.command)?.label ?? binding.command),
      when,
    };
  });

  const save = () => {
    const current = editing();
    const result = review();
    if (!current || !result || result.reserved) return;
    settingsStore.setKeybindingOverrides(
      assignChord(
        overrides(),
        { command: current.command, chord: result.chord, when: result.when, previous: current.previous },
        platform,
      ),
    );
    stopEditing();
  };

  // While recording, every key belongs to the recorder, ahead of the
  // keybinding service; Tab still moves focus and Escape cancels.
  const recordKey = (event: KeyboardEvent) => {
    if (!recording()) return;
    if (event.key === "Tab" && !event.ctrlKey && !event.altKey && !event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") {
      stopEditing();
      return;
    }
    const chord = chordFromEvent(event);
    if (!chord) return;
    setCaptured(chord);
    setRecording(false);
  };

  let dialogRef: HTMLDivElement | undefined;
  let closeButton: HTMLButtonElement | undefined;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !keyboardShortcutsDialogState.isOpen()) return;
    event.preventDefault();
    if (editing()) stopEditing();
    else keyboardShortcutsDialogState.close();
  };

  onMount(() => {
    window.addEventListener("keydown", recordKey, true);
    window.addEventListener("keydown", handleKeyDown);
    onCleanup(() => {
      window.removeEventListener("keydown", recordKey, true);
      window.removeEventListener("keydown", handleKeyDown);
    });
  });

  const close = () => {
    stopEditing();
    keyboardShortcutsDialogState.close();
  };

  return (
    <Show when={keyboardShortcutsDialogState.isOpen()}>
      <div
        class="settings-dialog-overlay"
        onClick={(event) => {
          if (event.currentTarget === event.target) close();
        }}
      >
        <div
          ref={(element) => {
            dialogRef = element;
          }}
          class="settings-dialog keyboard-shortcuts-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="keyboard-shortcuts-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => trapModalFocus(event, dialogRef)}
        >
          <header class="settings-dialog-header">
            <h2 id="keyboard-shortcuts-title" class="settings-dialog-title">
              Keyboard Shortcuts
            </h2>
            <div class="settings-dialog-header-actions">
              <ContextualHelpButton topicId="keyboard-reference" label="Open Keyboard Shortcuts help" />
              <button
                ref={(element) => {
                  closeButton = element;
                  queueMicrotask(() => closeButton?.focus());
                }}
                class="settings-dialog-close"
                type="button"
                aria-label="Close keyboard shortcuts"
                onClick={close}
              >
                <ProductIcon icon="close" />
              </button>
            </div>
          </header>
          <div class="keyboard-shortcuts-content">
            <div class="keyboard-shortcuts-toolbar">
              <input
                type="search"
                class="keyboard-shortcuts-search"
                placeholder="Search commands or shortcuts"
                aria-label="Search keyboard shortcuts"
                value={query()}
                onInput={(event) => setQuery(event.currentTarget.value)}
              />
              <span class="keyboard-shortcuts-keymap">
                {keybindingService.preset().label} keymap
              </span>
              <Show when={overrides().length > 0}>
                <button
                  type="button"
                  class="settings-dialog-secondary-button"
                  onClick={() => settingsStore.setKeybindingOverrides([])}
                >
                  Reset All
                </button>
              </Show>
            </div>
            <Show when={keybindingService.keymap().errors.length > 0}>
              <ul class="keyboard-shortcuts-errors" role="alert">
                <For each={keybindingService.keymap().errors}>{(error) => <li>{error}</li>}</For>
              </ul>
            </Show>
            <div class="keyboard-shortcuts-list" role="list">
              <For each={rows()}>
                {(row) => (
                  <div
                    class="keyboard-shortcuts-row"
                    classList={{ "is-customized": customized(row.command.id) }}
                    role="listitem"
                    aria-label={row.command.label}
                  >
                    <span class="keyboard-shortcuts-command">
                      <span class="keyboard-shortcuts-category">{row.command.category}</span>
                      {row.command.label}
                    </span>
                    <span class="keyboard-shortcuts-keys">
                      <For each={row.bindings}>
                        {(binding) => (
                          <span
                            class="keyboard-shortcuts-key"
                            classList={{ "is-user": binding.source === "user" }}
                          >
                            <button
                              type="button"
                              class="keyboard-shortcuts-key-change"
                              title={`Change ${label(binding.chord)}`}
                              aria-label={`Change ${label(binding.chord)} for ${row.command.label}`}
                              onClick={() => startEditing(row.command.id, binding)}
                            >
                              <kbd>{label(binding.chord)}</kbd>
                            </button>
                            <button
                              type="button"
                              class="keyboard-shortcuts-key-remove"
                              aria-label={`Remove ${label(binding.chord)} from ${row.command.label}`}
                              onClick={() =>
                                settingsStore.setKeybindingOverrides(
                                  removeBinding(overrides(), binding, platform),
                                )
                              }
                            >
                              <ProductIcon icon="close" size={12} />
                            </button>
                          </span>
                        )}
                      </For>
                      <button
                        type="button"
                        class="keyboard-shortcuts-add"
                        aria-label={`Add a shortcut for ${row.command.label}`}
                        title="Add a shortcut"
                        onClick={() => startEditing(row.command.id)}
                      >
                        <ProductIcon icon="add" size={12} />
                      </button>
                      <Show when={customized(row.command.id)}>
                        <button
                          type="button"
                          class="keyboard-shortcuts-reset"
                          aria-label={`Reset ${row.command.label}`}
                          title="Reset to the keymap's shortcuts"
                          onClick={() =>
                            settingsStore.setKeybindingOverrides(
                              resetCommand(overrides(), row.command.id),
                            )
                          }
                        >
                          <ProductIcon icon="history" size={12} />
                        </button>
                      </Show>
                    </span>
                    <Show when={editing()?.command === row.command.id}>
                      <div class="keyboard-shortcuts-recorder" role="group" aria-label="Record a shortcut">
                        <Show
                          when={review()}
                          fallback={
                            <span class="keyboard-shortcuts-recording" aria-live="polite">
                              Press the new shortcut. Escape cancels.
                            </span>
                          }
                        >
                          {(result) => (
                            <>
                              <kbd>{label(result().chord)}</kbd>
                              <Show when={result().reserved}>
                                <span class="keyboard-shortcuts-note is-error" role="alert">
                                  The system or Tycho's dialogs own this shortcut.
                                </span>
                              </Show>
                              <Show when={result().conflicts.length > 0}>
                                <span class="keyboard-shortcuts-note">
                                  Also bound to {result().conflicts.join(", ")}. The new
                                  shortcut wins.
                                </span>
                              </Show>
                              <For each={result().warnings}>
                                {(warning) => <span class="keyboard-shortcuts-note">{warning}</span>}
                              </For>
                              <span class="keyboard-shortcuts-recorder-actions">
                                <button
                                  type="button"
                                  class="tab-group-dialog-primary-button"
                                  disabled={result().reserved}
                                  onClick={save}
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  class="settings-dialog-secondary-button"
                                  onClick={() => {
                                    setCaptured(null);
                                    setRecording(true);
                                  }}
                                >
                                  Record Again
                                </button>
                                <button
                                  type="button"
                                  class="settings-dialog-secondary-button"
                                  onClick={stopEditing}
                                >
                                  Cancel
                                </button>
                              </span>
                            </>
                          )}
                        </Show>
                      </div>
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
}
