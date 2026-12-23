import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";
import { libraryPanel } from "../../state/libraryPanel";
import { toastStore } from "../../state/toastStore";
import { workspaceStore } from "../../state/workspaceStore";
import { MAX_LIBRARY_LABEL_LENGTH } from "../../utils/explorerLibrariesHelpers";
import { trapModalFocus } from "../../utils/modalFocusHelpers";
import { ContextualHelpButton } from "../ContextualHelpButton";

export function LibraryMembership(props: { path: string }) {
  const label = () => `In Library: ${libraryPanel.name()}`;
  return (
    <Show when={libraryPanel.contains(props.path)}>
      <span class="library-membership inline-flex shrink-0 align-middle" role="img" aria-label={label()} title={label()}>
        <svg aria-hidden="true" width="8" height="8" viewBox="0 0 8 8">
          <path fill="var(--dpu-green)" d="M4 0.5 7.5 4 4 7.5.5 4Z" />
        </svg>
      </span>
    </Show>
  );
}

export function NewLibraryDialog(props: { paths: string[]; onDismiss: () => void }) {
  const [name, setName] = createSignal("");
  const [error, setError] = createSignal("");
  const opener = document.activeElement;
  let input!: HTMLInputElement;
  onMount(() => input.focus());
  onCleanup(() => {
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
  });
  const submit = () => {
    const label = name().trim();
    if (!label) return;
    const clash = libraryPanel.targets().some((target) => target.label.toLowerCase() === label.toLowerCase());
    const entry = !clash && workspaceStore.createLibrary(label, props.paths);
    if (!entry) {
      setError(`A library named "${label}" already exists.`);
      return;
    }
    libraryPanel.select(entry.id);
    toastStore.show({ variant: "success", message: `Created ${entry.label} (${entry.members.length}).` });
    props.onDismiss();
  };
  return (
    <Portal>
      <div class="file-list-operation-dialog-overlay" style={{ position: "fixed", "z-index": 1000 }}>
        <form
          class="file-list-operation-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="New Library"
          onClick={(event) => event.stopPropagation()}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Escape") {
              event.preventDefault();
              props.onDismiss();
            } else trapModalFocus(event, event.currentTarget);
          }}
        >
          <div class="file-list-operation-dialog-heading">
            <div class="file-list-operation-dialog-title">New Library</div>
            <ContextualHelpButton topicId="navigating" label="Open New Library help" />
          </div>
          <p class="file-list-operation-dialog-description">
            {props.paths.length} {props.paths.length === 1 ? "reference" : "references"}. Original files and folders stay in place.
          </p>
          <input
            ref={input}
            aria-label="Library name"
            placeholder="Library name"
            class="file-list-operation-dialog-input"
            maxLength={MAX_LIBRARY_LABEL_LENGTH}
            value={name()}
            onInput={(event) => { setName(event.currentTarget.value); setError(""); }}
          />
          <Show when={error()}><p role="alert">{error()}</p></Show>
          <div class="file-list-operation-dialog-actions">
            <button type="button" class="file-list-op-dialog-cancel" onClick={props.onDismiss}>Cancel</button>
            <button type="submit" class="file-list-op-dialog-confirm" disabled={!name().trim()}>Create</button>
          </div>
        </form>
      </div>
    </Portal>
  );
}

export function AddToLibraryMenu(props: { path: string; selectedPaths: string[]; onDismiss: () => void }) {
  const [expanded, setExpanded] = createSignal(false);
  const [creating, setCreating] = createSignal<string[]>();
  const paths = () => {
    const selected = props.selectedPaths;
    return selected.includes(props.path) ? selected : [props.path];
  };
  return (
    <>
      <li role="none">
        <button type="button" role="menuitem" aria-expanded={expanded()}
          class="tree-context-menu-item tree-context-menu-item--expandable w-full"
          onClick={() => setExpanded((open) => !open)}>
          Add to Library <span aria-hidden="true">{expanded() ? "▾" : "▸"}</span>
        </button>
      </li>
      <Show when={expanded()}>
        <For each={libraryPanel.targets()}>
          {(target) => (
            <li role="none">
              <button type="button" role="menuitem"
                class="tree-context-menu-item tree-context-menu-item--nested w-full text-left"
                onClick={() => { libraryPanel.add(target, paths()); props.onDismiss(); }}>
                {target.label}
              </button>
            </li>
          )}
        </For>
        <li role="none">
          <button type="button" role="menuitem"
            class="tree-context-menu-item tree-context-menu-item--nested w-full text-left"
            onClick={() => setCreating(paths())}>
            New Library…
          </button>
        </li>
      </Show>
      <Show when={creating()}>
        {(paths) => <NewLibraryDialog paths={paths()} onDismiss={props.onDismiss} />}
      </Show>
    </>
  );
}
