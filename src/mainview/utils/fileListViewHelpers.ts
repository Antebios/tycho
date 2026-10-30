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

/**
 * Stops Chromium from starting its middle-click *autoscroll* gesture on a file
 * row.
 *
 * Middle-mousedown inside a scrollable region puts Chromium (and therefore
 * WebView2) into autoscroll mode. It then consumes the matching mouseup to
 * leave that mode, so no `auxclick` is ever dispatched and our
 * middle-click-to-open-in-a-new-tab handler silently never runs. Cancelling the
 * default on the mousedown keeps the gesture ours.
 *
 * Only middle-button presses that land on a file entry are suppressed, so
 * autoscroll still works everywhere else in the pane.
 */
export function suppressMiddleClickAutoscroll(event: MouseEvent): void {
  if (event.button !== 1) return;
  const target = event.target as HTMLElement | null;
  if (!target?.closest("[data-file-entry]")) return;
  event.preventDefault();
}

/** Return the leaf segment for either POSIX or Windows-style paths. */
export function getPathLeaf(path: string): string {
  if (!path) return "";
  const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "");
  if (!normalized) return "";
  const idx = normalized.lastIndexOf("/");
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

/**
 * Return the parent directory for either POSIX or Windows-style paths.
 * Used by search-result navigation to jump to a matched file's containing
 * folder. Falls back to the input path when there's no parent to resolve
 * (e.g. already a root path).
 */
export function getParentPath(path: string): string {
  if (!path) return "";
  const usesBackslash = path.includes("\\") && !path.includes("/");
  const separator = usesBackslash ? "\\" : "/";
  const normalized = path.replace(/[/\\]+$/, "");
  const idx = normalized.lastIndexOf(separator);
  if (idx < 0) return path;
  if (idx === 0) return separator; // POSIX root
  // Windows drive root, e.g. "C:\" — keep the trailing separator.
  if (idx === 2 && normalized[1] === ":") return normalized.slice(0, idx + 1);
  return normalized.slice(0, idx);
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
  if (operation.kind === "copy") {
    return `Paste failed (copy). ${fallback}`;
  }
  if (operation.kind === "cut") {
    return `Paste failed (move). ${fallback}`;
  }
  return fallback;
}

/** Build richer success feedback for paste operations, including conflict rename cases. */
export function buildPasteSuccessMessage(
  kind: "copy" | "cut",
  sourcePath: string,
  targetPath: string | null,
): string {
  const sourceLeaf = getPathLeaf(sourcePath) || "item";
  const targetLeaf = getPathLeaf(targetPath ?? "") || sourceLeaf;
  const verb = kind === "copy" ? "Copied" : "Moved";

  if (targetLeaf !== sourceLeaf) {
    return `${verb} ${sourceLeaf} as ${targetLeaf} (name conflict resolved).`;
  }

  return `${verb} ${targetLeaf}`;
}

export type BreadcrumbSegment = {
  label: string;
  path: string;
};

/**
 * Builds the clickable breadcrumb trail segments for a given path, handling
 * POSIX absolute paths, Windows drive paths, and relative fallback paths.
 * Shared between the primary pane (FileListView) and split-pane secondary
 * views so both render an identical breadcrumb.
 */
export function buildBreadcrumbSegments(path: string): BreadcrumbSegment[] {
  const usesBackslash = path.includes("\\");
  const normalize = (value: string) => value.replace(/\\/g, "/");
  const denormalize = (value: string) =>
    usesBackslash ? value.replace(/\//g, "\\") : value;

  const normalized = normalize(path).replace(/\/+$/, "");
  if (!normalized) {
    // The POSIX filesystem root still gets its crumb so the path row renders.
    return /^\/+$/.test(normalize(path))
      ? [{ label: "root", path: denormalize("/") }]
      : [];
  }

  const segments: BreadcrumbSegment[] = [];

  // Windows drive path, e.g. C:/Users/Richard
  if (/^[A-Za-z]:\//.test(normalized)) {
    const drive = normalized.slice(0, 2);
    let current = `${drive}/`;
    segments.push({ label: drive, path: denormalize(current) });

    const parts = normalized.slice(3).split("/").filter(Boolean);
    for (const part of parts) {
      current += `${part}/`;
      segments.push({ label: part, path: denormalize(current) });
    }

    return segments;
  }

  // UNC share, e.g. \\server\share\dir: the share is one root crumb.
  const unc = /^\/\/([^/]+)\/([^/]+)(.*)$/.exec(normalized);
  if (unc) {
    const [, server, share, rest] = unc;
    let current = `\\\\${server}\\${share}\\`;
    segments.push({ label: `\\\\${server}\\${share}`, path: current });
    for (const part of rest.split("/").filter(Boolean)) {
      current += `${part}\\`;
      segments.push({ label: part, path: current });
    }
    return segments;
  }

  // POSIX absolute path, e.g. /home/richard/dev
  if (normalized.startsWith("/")) {
    let current = "/";
    segments.push({ label: "root", path: denormalize(current) });

    const parts = normalized.slice(1).split("/").filter(Boolean);
    for (const part of parts) {
      current = current.endsWith("/")
        ? `${current}${part}`
        : `${current}/${part}`;
      segments.push({ label: part, path: denormalize(current) });
    }

    return segments;
  }

  // Relative fallback path
  let current = "";
  for (const part of normalized.split("/").filter(Boolean)) {
    current = current ? `${current}/${part}` : part;
    segments.push({ label: part, path: denormalize(current) });
  }

  return segments;
}

/**
 * Infer a short, human-readable "file type" label from a filename's
 * extension (e.g. "photo.png" -> "Image"). Shared between the primary
 * pane's and split-pane secondary view's List-mode "Type" column.
 */
export function inferFileType(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (!ext) return "File";
  const typeMap: Record<string, string> = {
    txt: "Text",
    md: "Markdown",
    json: "JSON",
    js: "JS",
    ts: "TypeScript",
    tsx: "TSX",
    jsx: "JSX",
    css: "CSS",
    html: "HTML",
    png: "Image",
    jpg: "Image",
    jpeg: "Image",
    gif: "Image",
    svg: "Image",
    pdf: "PDF",
    zip: "Archive",
    tar: "Archive",
    gz: "Archive",
  };
  return typeMap[ext] || ext.toUpperCase();
}
