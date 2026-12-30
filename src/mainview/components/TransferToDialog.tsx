import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { paneCommandHandlers } from "../state/paneCommandHandlers";
import { transferDialogState } from "../state/transferDialogState";
import { selectionReview, type SelectionCapture } from "../state/selectionReview";
import { getParentPath } from "../utils/fileListViewHelpers";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import {
  TRANSFER_CONFLICT_CHOICES,
  summarizeTransferSources,
  type TransferConflictChoice,
} from "../utils/transferDialogHelpers";
import { createPathCompletion } from "./views/pane/pathCompletion";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";

/**
 * Copy To / Move To (Alpha UX R9; render 04 `copy`). The destination defaults
 * to the other pane's folder. The dialog lists the sources and their size,
 * offers a conflict choice, and completes folder names with Tab.
 */
export function TransferToDialog(): JSX.Element {
  let dialogRef: HTMLDivElement | undefined;
  let destinationInput: HTMLInputElement | undefined;
  let selection: SelectionCapture | null = null;
  let libraryOpener: HTMLElement | null = null;
  const [destination, setDestination] = createSignal("");
  const [message, setMessage] = createSignal("");
  const [conflictChoice, setConflictChoice] = createSignal<TransferConflictChoice>("ask");
  // Tab completes only after typing in the field, so Tab still moves focus otherwise.
  const [edited, setEdited] = createSignal(false);
  const completePath = createPathCompletion(destination, setDestination);

  const request = transferDialogState.request;
  const verb = () => (request()?.kind === "copy" ? "Copy" : "Move");
  const summary = createMemo(() => {
    const current = request();
    if (!current) return null;
    const sources =
      current.sources ??
      current.sourcePaths.map((path) => ({
        name: path.split(/[\\/]/).filter(Boolean).pop() ?? path,
        isDirectory: false,
      }));
    return summarizeTransferSources(sources);
  });
  const sourceFolder = () => {
    const library = request()?.libraryName;
    if (library) return `Library: ${library}`;
    const first = request()?.sourcePaths[0];
    return first ? getParentPath(first) : "";
  };
  const itemCount = () => request()?.sourcePaths.length ?? 0;
  const itemLabel = () => `${itemCount()} ${itemCount() === 1 ? "item" : "items"}`;

  createEffect(
    on(request, (current) => {
      if (!current) return;
      libraryOpener = current.libraryName && document.activeElement instanceof HTMLElement
        ? document.activeElement : null;
      selection = current.libraryName ? null : selectionReview.capture(undefined, current.sourcePaths);
      setDestination(current.destination);
      setMessage("");
      setConflictChoice("ask");
      setEdited(false);
      queueMicrotask(() => {
        destinationInput?.focus();
        destinationInput?.select();
      });
    }),
  );

  const close = () => {
    transferDialogState.close();
    if (libraryOpener?.isConnected) libraryOpener.focus({ preventScroll: true });
    libraryOpener = null;
  };

  const apply = () => {
    const current = request();
    const target = destination().trim();
    if (!current) return;
    if (!target) {
      setMessage("Enter a destination folder.");
      return;
    }
    close();
    void paneCommandHandlers.handlers()?.transferTo(
      current.kind, current.sourcePaths, target, conflictChoice(), selection,
      current.libraryName ? "library" : undefined,
    );
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!request() || event.key !== "Escape") return;
    event.preventDefault();
    close();
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown);
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown));
  });

  return (
    <Show when={request()}>
      <div class="settings-dialog-overlay">
        <div
          ref={dialogRef}
          class="settings-dialog tab-group-dialog transfer-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="transfer-to-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            // Path completion already handled this Tab.
            if (!event.defaultPrevented) trapModalFocus(event, dialogRef);
          }}
        >
          <header class="settings-dialog-header">
            <h2 id="transfer-to-title" class="settings-dialog-title">
              {verb()} To
            </h2>
            <div class="settings-dialog-header-actions">
              <ContextualHelpButton
                topicId="working-with-files"
                label="Open Working with Files help"
              />
              <button class="settings-dialog-close" type="button" aria-label="Close" onClick={close}>
                <ProductIcon icon="close" />
              </button>
            </div>
          </header>
          <form
            class="tab-group-dialog-content transfer-dialog-content"
            onSubmit={(event) => {
              event.preventDefault();
              apply();
            }}
          >
            <section class="transfer-dialog-sources" aria-label={`${verb()} ${itemLabel()}`}>
              <p class="transfer-dialog-label">
                {verb()} {itemLabel()} from <span class="transfer-dialog-path">{sourceFolder()}</span>
              </p>
              <div class="transfer-dialog-chips">
                <For each={summary()?.shownNames ?? []}>
                  {(name, index) => <span class="transfer-dialog-chip" title={request()?.sourcePaths[index()]}>{name}</span>}
                </For>
                <Show when={(summary()?.hiddenCount ?? 0) > 0}>
                  <span class="transfer-dialog-chip is-more">+{summary()?.hiddenCount} more</span>
                </Show>
                <span class="transfer-dialog-size">{summary()?.sizeLabel}</span>
              </div>
            </section>
            <label class="settings-dialog-field tab-group-dialog-field">
              <span>Destination folder</span>
              <input
                ref={destinationInput}
                value={destination()}
                spellcheck={false}
                aria-describedby="transfer-dialog-destination-hint"
                onInput={(event) => {
                  setDestination(event.currentTarget.value);
                  setEdited(true);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Tab" && edited()) void completePath(event);
                }}
              />
            </label>
            <p id="transfer-dialog-destination-hint" class="transfer-dialog-hint">
              Starts at the other pane's folder. While you type, <kbd>Tab</kbd> completes folder
              names.
            </p>
            <fieldset class="transfer-dialog-conflicts">
              <legend class="transfer-dialog-label">If a name already exists</legend>
              <div class="transfer-dialog-choices">
                <For each={TRANSFER_CONFLICT_CHOICES}>
                  {(choice) => (
                    <label
                      class="transfer-dialog-choice"
                      classList={{ "is-selected": conflictChoice() === choice.value }}
                    >
                      <input
                        type="radio"
                        name="transfer-conflict-choice"
                        value={choice.value}
                        checked={conflictChoice() === choice.value}
                        onChange={() => setConflictChoice(choice.value)}
                      />
                      {choice.label}
                    </label>
                  )}
                </For>
              </div>
            </fieldset>
            <Show when={message()}>
              <p class="settings-dialog-error tab-group-dialog-error" role="alert">
                {message()}
              </p>
            </Show>
            <p class="transfer-dialog-hint">
              {conflictChoice() === "ask"
                ? "Review each conflict before any files are written."
                : "This choice applies only to this transfer."}
            </p>
            <div class="tab-group-dialog-actions transfer-dialog-actions">
              <button
                type="button"
                class="settings-dialog-secondary-button transfer-dialog-queue"
                disabled
                title="Available with the MVP4 File Operation Queue"
              >
                Queue (MVP4)
              </button>
              <span class="transfer-dialog-spacer" />
              <button
                type="button"
                class="settings-dialog-secondary-button"
                aria-label="Cancel"
                onClick={close}
              >
                Cancel <kbd>Esc</kbd>
              </button>
              <button type="submit" class="tab-group-dialog-primary-button" aria-label={verb()}>
                {verb()} <kbd>Enter</kbd>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Show>
  );
}
