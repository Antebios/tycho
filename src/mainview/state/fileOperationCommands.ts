import { invoke } from "@tauri-apps/api/core";
import type {
  FileOperationRequest,
  FileOperationResponse,
} from "../../types/tauri.types";

export async function executeFileOperation(
  operation: FileOperationRequest,
): Promise<FileOperationResponse> {
  return invoke<FileOperationResponse>("execute_file_operation", { operation });
}

export const fileOperationCommands = {
  rename: (path: string, newName: string) =>
    executeFileOperation({ kind: "rename", path, newName }),

  delete: (path: string) => executeFileOperation({ kind: "delete", path }),

  newFile: (directory: string, name: string) =>
    executeFileOperation({ kind: "newFile", directory, name }),

  newFolder: (directory: string, name: string) =>
    executeFileOperation({ kind: "newFolder", directory, name }),

  copy: (sourcePath: string, targetDirectory: string) =>
    executeFileOperation({
      kind: "copy",
      sourcePath,
      targetDirectory,
    }),

  cut: (sourcePath: string, targetDirectory: string) =>
    executeFileOperation({
      kind: "cut",
      sourcePath,
      targetDirectory,
    }),
};
