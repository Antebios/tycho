import { invoke } from "@tauri-apps/api/core";
import type {
  ConflictPolicy,
  FileOperationRequest,
  FileOperationResponse,
} from "../../types/tauri.types";
import { fileOperationActivity, fileOperationActivityKind } from "./fileOperationActivity";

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

  copy: (
    sourcePath: string,
    targetDirectory: string,
    conflictPolicy?: ConflictPolicy,
  ) =>
    executeFileOperation({
      kind: "copy",
      sourcePath,
      targetDirectory,
      conflictPolicy,
    }),

  cut: (
    sourcePath: string,
    targetDirectory: string,
    conflictPolicy?: ConflictPolicy,
  ) =>
    executeFileOperation({
      kind: "cut",
      sourcePath,
      targetDirectory,
      conflictPolicy,
    }),
};

