import { createSignal } from "solid-js";
import {
  addActivityEntry,
  disableEntryUndo,
  findNextRedoable,
  findNextUndoable,
  markEntryRedone,
  markEntryUndone,
  type ActivityEntry,
  type ActivityVariant,
} from "../utils/activityHistoryStoreHelpers";
import { toastStore } from "./toastStore";
import { settingsStore } from "./settingsStore";

const [entries, setEntries] = createSignal<ActivityEntry[]>([]);
const [unreadCount, setUnreadCount] = createSignal(0);

let entryIdCounter = 0;

export interface RecordActivityInput {
  message: string;
  variant: ActivityVariant;
  undo?: () => Promise<void>;
  redo?: () => Promise<void>;
  /** Also surface a toast for this entry; defaults to true. */
  toast?: boolean;
  /** Toast auto-dismiss override (ms), or `null` for sticky. */
  toastDurationMs?: number | null;
}

function retention(): number {
  return settingsStore.state.activityHistoryRetention;
}

export const activityHistoryStore = {
  entries,
  unreadCount,

  /** Records a completed (or failed) file operation into the unified
   * activity-history / undo-redo log, and optionally surfaces a toast. */
  record(input: RecordActivityInput): string {
    entryIdCounter += 1;
    const id = `activity-${entryIdCounter}`;
    setEntries((list) =>
      addActivityEntry(
        list,
        {
          id,
          timestamp: Date.now(),
          message: input.message,
          variant: input.variant,
          undo: input.undo,
          redo: input.redo,
        },
        retention(),
      ),
    );
    setUnreadCount((count) => count + 1);

    if (input.toast !== false) {
      toastStore.show({
        message: input.message,
        variant: input.variant,
        durationMs: input.toastDurationMs,
        action: input.undo
          ? {
              label: "Undo",
              onAction: () => {
                void activityHistoryStore.undo(id);
              },
            }
          : undefined,
      });
    }

    return id;
  },

  canUndo: () => findNextUndoable(entries()) !== null,
  canRedo: () => findNextRedoable(entries()) !== null,

  /** Undoes the most recent undoable entry, or a specific entry by id
   * (used by the history panel's per-entry Undo button). */
  async undo(id?: string): Promise<void> {
    const target = id
      ? entries().find((entry) => entry.id === id && !entry.undone && entry.undo)
      : findNextUndoable(entries());
    if (!target?.undo) return;

    try {
      await target.undo();
      setEntries((list) => markEntryUndone(list, target.id));
      toastStore.show({ message: `Undid: ${target.message}`, variant: "info" });
    } catch (error) {
      setEntries((list) => disableEntryUndo(list, target.id));
      toastStore.show({
        message: `Could not undo "${target.message}": ${String(error)}`,
        variant: "error",
      });
    }
  },

  async redo(): Promise<void> {
    const target = findNextRedoable(entries());
    if (!target?.redo) return;

    try {
      await target.redo();
      setEntries((list) => markEntryRedone(list, target.id));
      toastStore.show({ message: `Redid: ${target.message}`, variant: "info" });
    } catch (error) {
      toastStore.show({
        message: `Could not redo "${target.message}": ${String(error)}`,
        variant: "error",
      });
    }
  },

  clear(): void {
    setEntries([]);
  },

  /** Resets the unread badge — call when the history panel is opened. */
  markAllRead(): void {
    setUnreadCount(0);
  },
};
