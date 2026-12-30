import { invoke } from "@tauri-apps/api/core";
import type {
  ArchiveConflictInspection,
  ArchiveOperationProgress,
  ArchiveOperationRequest,
  ArchiveOperationResponse,
} from "../../types/tauri.types";
import { fileOperationActivity, fileOperationActivityKind } from "./fileOperationActivity";

export function inspectArchiveConflicts(
  archivePath: string,
  destinationDirectory?: string,
): Promise<ArchiveConflictInspection> {
  return invoke<ArchiveConflictInspection>("inspect_archive_conflicts", {
    archivePath,
    destinationDirectory,
  });
}

export async function selectArchiveDestination(
  defaultPath: string,
): Promise<string | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const selected = await open({
    directory: true,
    multiple: false,
    defaultPath,
    title: "Extract archive to folder",
  });
  return typeof selected === "string" ? selected : null;
}

export function executeArchiveOperation(
  operation: ArchiveOperationRequest,
  requestId: string,
): Promise<ArchiveOperationResponse> {
  if (operation.kind === "extractHere" || operation.kind === "extractToDirectory") {
    if (!operation.inspectionId || !Array.isArray(operation.decisions)) {
      return Promise.reject(new Error("Incomplete archive conflict decisions."));
    }
  }
  return fileOperationActivity.track(fileOperationActivityKind(operation), () =>
    invoke<ArchiveOperationResponse>("execute_archive_operation", {
      operation,
      requestId,
    }),
  );
}

export function cancelArchiveOperation(requestId: string): Promise<void> {
  return invoke<void>("cancel_archive_operation", { requestId });
}

export async function listenToArchiveProgress(
  onProgress: (progress: ArchiveOperationProgress) => void,
): Promise<() => void> {
  const { listen } = await import("@tauri-apps/api/event");
  return listen<ArchiveOperationProgress>("archive-operation-progress", (event) => {
    onProgress(event.payload);
  });
}

export function createArchiveRequestId(): string {
  return globalThis.crypto?.randomUUID?.() ??
    `archive-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
