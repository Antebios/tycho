import { invoke } from "@tauri-apps/api/core";
import type {
  FileTransferInspection,
  FileOperationRequest,
  FileOperationResponse,
} from "../../types/tauri.types";
import { fileOperationActivity, fileOperationActivityKind } from "./fileOperationActivity";
import type {
  ConflictReview,
  PairDecision,
  TransferConflictChoice,
} from "../utils/transferDialogHelpers";

type TransferRequest = Extract<FileOperationRequest, { kind: "copy" | "cut" }>;

/** Inspect the actual destination (including hidden entries and unopened
 * folders), then settle every Ask decision before invoking any mutation. */
export async function prepareTransfers(
  kind: "copy" | "cut",
  sourcePaths: readonly string[],
  targetDirectory: string,
  choice: TransferConflictChoice,
  review: (request: ConflictReview) => Promise<PairDecision[] | null>,
): Promise<Array<{ request: TransferRequest; error?: string }> | null> {
  const items = await invoke<FileTransferInspection[]>("inspect_file_transfers", {
    sourcePaths,
    targetDirectory,
  });
  if (items?.length !== sourcePaths.length) throw new Error("Incomplete transfer inspection");
  const pairs = items.flatMap((item) => {
    if (!("conflict" in item) || !item.conflict) return [];
    const { sourcePath, targetPath } = item.conflict;
    return kind === "cut" && sourcePath === targetPath ? [] : [item.conflict];
  });
  const decisions = choice === "ask" && pairs.length ? await review({ kind, pairs }) : [];
  if (!decisions) return null;
  const policies = new Map(decisions.map(({ pair, policy }) => [pair, policy]));
  return items.map((item, index) => {
    const request: TransferRequest = { kind, sourcePath: sourcePaths[index], targetDirectory };
    if ("error" in item) return { request, error: item.error };
    const { expected, conflict } = item;
    // A preset overwrite only applies to an inspected collision, never to a
    // new destination that appears during the batch.
    const preset = choice === "overwrite" && !conflict ? "autoRename" : choice;
    const conflictPolicy = preset === "ask"
      ? (conflict && policies.get(conflict)) || "autoRename"
      : preset;
    return { request: { ...request, conflictPolicy, expected } };
  });
}

export async function executeFileOperation(
  operation: FileOperationRequest,
): Promise<FileOperationResponse> {
  return fileOperationActivity.track(fileOperationActivityKind(operation), () =>
    invoke<FileOperationResponse>("execute_file_operation", { operation }),
  );
}

/**
 * Restores a file/folder from the OS trash back to its original path.
 * Only supported on Windows and Freedesktop-Trash-spec Linux (the Rust
 * `trash` crate has no macOS equivalent) — rejects with an error there,
 * which callers (the undo stack) should treat as "cannot undo this delete".
 */
export async function restoreFromTrash(originalPath: string): Promise<void> {
  return invoke<void>("restore_from_trash", { originalPath });
}

export const fileOperationCommands = {
  rename: (path: string, newName: string) =>
    executeFileOperation({ kind: "rename", path, newName }),

  /** Moves to the OS trash — reversible via `restoreFromTrash` where supported. */
  delete: (path: string) => executeFileOperation({ kind: "delete", path }),

  /** Bypasses the trash entirely — irreversible. */
  permanentDelete: (path: string) =>
    executeFileOperation({ kind: "permanentDelete", path }),

  newFile: (directory: string, name: string) =>
    executeFileOperation({ kind: "newFile", directory, name }),

  newFolder: (directory: string, name: string) =>
    executeFileOperation({ kind: "newFolder", directory, name }),

  // Undo and redo never replay a previous overwrite decision.
  copy: (sourcePath: string, targetDirectory: string) =>
    executeFileOperation({ kind: "copy", sourcePath, targetDirectory, conflictPolicy: "autoRename" }),

  cut: (sourcePath: string, targetDirectory: string) =>
    executeFileOperation({ kind: "cut", sourcePath, targetDirectory, conflictPolicy: "autoRename" }),
};

