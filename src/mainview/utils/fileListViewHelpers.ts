import type {
  FileOperationRequest,
  FileOperationResponse,
} from "../../types/tauri.types";

/** Join a directory path and a child name with the correct platform separator. */
export function buildChildPath(directory: string, name: string): string {
  if (!directory) return name;
  if (directory.endsWith("/") || directory.endsWith("\\")) {
    return `${directory}${name}`;
  }
  const separator = directory.includes("\\") ? "\\" : "/";
  return `${directory}${separator}${name}`;
}

export type LeafNameValidation =
  | { ok: true; name: string }
  | { ok: false; message: string };

/**
 * Validate a leaf file/folder name (trimmed, non-empty, no path separators).
 * Pure — no side effects. Callers handle the UI feedback.
 */
export function validateLeafName(value: string): LeafNameValidation {
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, message: "Name cannot be empty." };
  }
  if (/[\\/]/.test(trimmed)) {
    return { ok: false, message: "Name cannot contain path separators." };
  }
  return { ok: true, name: trimmed };
}

/** Map a failed FileOperationResponse to a user-friendly error message. */
export function buildErrorFeedbackMessage(
  response: FileOperationResponse,
  operation: FileOperationRequest,
): string {
  const fallback = response.error ?? `Failed operation: ${response.operation}`;
  const lower = fallback.toLowerCase();

  if (lower.includes("already exists") || lower.includes("exist")) {
    return "Operation failed: a file or folder with that name already exists.";
  }
  if (
    lower.includes("permission denied") ||
    lower.includes("access is denied")
  ) {
    return "Operation failed: permission denied for this location.";
  }
  if (lower.includes("not found") || lower.includes("no such")) {
    return "Operation failed: target path was not found.";
  }
  if (operation.kind === "rename") {
    return `Rename failed. ${fallback}`;
  }
  if (operation.kind === "delete") {
    return `Delete failed. ${fallback}`;
  }
  if (operation.kind === "newFile" || operation.kind === "newFolder") {
    return `Create failed. ${fallback}`;
  }
  return fallback;
}
