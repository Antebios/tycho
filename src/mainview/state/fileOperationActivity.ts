import { createSignal } from "solid-js";
import type { ArchiveOperationRequest, FileOperationRequest } from "../../types/tauri.types";

export type FileOperationActivityKind =
  | "copy"
  | "move"
  | "delete"
  | "rename"
  | "create"
  | "extract"
  | "compress";

const VERBS: Record<FileOperationActivityKind, string> = {
  copy: "Copying",
  move: "Moving",
  delete: "Deleting",
  rename: "Renaming",
  create: "Creating",
  extract: "Extracting",
  compress: "Compressing",
};

export function fileOperationActivityKind(
  operation: FileOperationRequest | ArchiveOperationRequest,
): FileOperationActivityKind {
  switch (operation.kind) {
    case "copy":
      return "copy";
    case "cut":
      return "move";
    case "delete":
    case "permanentDelete":
      return "delete";
    case "rename":
      return "rename";
    case "newFile":
    case "newFolder":
      return "create";
    case "compressToZip":
      return "compress";
    default:
      return "extract";
  }
}

/** The status bar's file-operations text (Alpha UX R9; render 02). */
export function describeFileOperations(running: readonly FileOperationActivityKind[]): string {
  if (running.length === 0) return "No file operations";
  if (running.length === 1) return `${VERBS[running[0]]}…`;
  return `${running.length} file operations…`;
}

const [running, setRunning] = createSignal<readonly FileOperationActivityKind[]>([]);
const [transferHint, setTransferHint] = createSignal("");

/** File operations in flight, shown in the status bar. */
export const fileOperationActivity = {
  running,
  transferHint,
  setTransferHint,

  async track<T>(kind: FileOperationActivityKind, work: () => Promise<T>): Promise<T> {
    setRunning((list) => [...list, kind]);
    try {
      return await work();
    } finally {
      setRunning((list) => {
        const index = list.indexOf(kind);
        return index < 0 ? list : [...list.slice(0, index), ...list.slice(index + 1)];
      });
    }
  },
};
