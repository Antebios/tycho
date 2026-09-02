import { For, Show, createMemo, createSignal, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { activityHistoryStore } from "../../state/activityHistoryStore";
import { filterActivityEntries } from "../../utils/activityHistoryStoreHelpers";
import "./HistoryView.css";

function formatTimestamp(ts: number): string {
  const date = new Date(ts);
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Activity History side panel (MVP2 Phase 4, §10) — a persistent log of
 * file-operation activity beyond a toast's lifetime, doubling as the
 * undo/redo entry point (the same closures power both the toast "Undo"
 * button and this panel's per-entry Undo button).
 */
export function HistoryView(): JSX.Element {
  const [query, setQuery] = createSignal("");

  onMount(() => {
    // Opening the panel implicitly acknowledges any unread activity —
    // mirrors how the ActivityBar badge resets on open.
    activityHistoryStore.markAllRead();
  });

  const visibleEntries = createMemo(() =>
    filterActivityEntries(activityHistoryStore.entries(), query()),
  );

  // Only the single "next redoable" entry (the most recently undone entry
  // whose redo chain hasn't been invalidated) can meaningfully show a Redo
  // button — redo() always targets that one entry, not an arbitrary one.
  const nextRedoableId = createMemo(() => {
    const undoneEntries = activityHistoryStore
      .entries()
      .filter((entry) => entry.undone && !entry.redoInvalidated && entry.redo);
    return undoneEntries[0]?.id ?? null;
  });

  return (
    <div class="history-view">
      <div class="history-view-toolbar">
        <input
          class="history-view-search"
          type="text"
          placeholder="Filter activity…"
          value={query()}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          aria-label="Filter activity history"
        />
        <button
          type="button"
          class="history-view-clear-btn"
          onClick={() => activityHistoryStore.clear()}
          disabled={activityHistoryStore.entries().length === 0}
        >
          Clear All
        </button>
      </div>

      <Show
        when={visibleEntries().length > 0}
        fallback={
          <div class="panel-placeholder">
            <div class="panel-placeholder-text">
              {activityHistoryStore.entries().length === 0
                ? "No activity yet — file operations (copy, delete, rename, etc.) will appear here."
                : "No matching activity."}
            </div>
          </div>
        }
      >
        <ul class="history-view-list" role="list">
          <For each={visibleEntries()}>
            {(entry) => (
              <li
                class={`history-view-item history-view-item-${entry.variant}${entry.undone ? " is-undone" : ""}`}
              >
                <div class="history-view-item-main">
                  <span class="history-view-item-message">
                    {entry.message}
                  </span>
                  <span class="history-view-item-time">
                    {formatTimestamp(entry.timestamp)}
                  </span>
                </div>
                <div class="history-view-item-actions">
                  <Show when={entry.undone}>
                    <span class="history-view-item-badge">Undone</span>
                  </Show>
                  <Show when={!entry.undone && entry.undo}>
                    <button
                      type="button"
                      class="history-view-undo-btn"
                      onClick={() => void activityHistoryStore.undo(entry.id)}
                    >
                      Undo
                    </button>
                  </Show>
                  <Show when={entry.undone && entry.id === nextRedoableId()}>
                    <button
                      type="button"
                      class="history-view-undo-btn"
                      onClick={() => void activityHistoryStore.redo()}
                    >
                      Redo
                    </button>
                  </Show>
                </div>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );
}
