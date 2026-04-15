import type { FileEntry } from "../../types/tauri.types";

export type SortBy = "name" | "modified" | "size" | "type";

function getFileType(name: string): string {
  if (name.endsWith("/")) return "Folder";

  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (!ext) return "File";

  const typeMap: Record<string, string> = {
    txt: "Text File",
    md: "Markdown",
    json: "JSON",
    js: "JavaScript",
    ts: "TypeScript",
    tsx: "TypeScript React",
    jsx: "JavaScript React",
    css: "CSS",
    html: "HTML",
    png: "Image",
    jpg: "Image",
    jpeg: "Image",
    gif: "Image",
    svg: "Image",
    pdf: "PDF",
    zip: "Archive",
    rar: "Archive",
    tar: "Archive",
    gz: "Archive",
  };

  return typeMap[ext] || `${ext.toUpperCase()} File`;
}

export function sortEntries(
  entries: FileEntry[],
  sortBy: SortBy,
  sortAsc: boolean,
): FileEntry[] {
  const next = [...entries];

  next.sort((a, b) => {
    let aVal: string | number;
    let bVal: string | number;

    switch (sortBy) {
      case "name":
        aVal = a.name.toLowerCase();
        bVal = b.name.toLowerCase();
        break;
      case "modified":
        aVal = a.modified;
        bVal = b.modified;
        break;
      case "size":
        aVal = a.size;
        bVal = b.size;
        break;
      case "type":
        aVal = getFileType(a.name).toLowerCase();
        bVal = getFileType(b.name).toLowerCase();
        break;
      default:
        return 0;
    }

    if (typeof aVal === "string") {
      const cmp = aVal.localeCompare(bVal as string);
      return sortAsc ? cmp : -cmp;
    }

    const diff = (aVal as number) - (bVal as number);
    return sortAsc ? diff : -diff;
  });

  return next;
}

export function filterAndSortEntries(
  entries: FileEntry[],
  filterText: string,
  sortBy: SortBy,
  sortAsc: boolean,
): FileEntry[] {
  let next = [...entries];

  if (filterText.trim()) {
    try {
      const regex = new RegExp(filterText, "i");
      next = next.filter((entry) => regex.test(entry.name));
    } catch {
      // Invalid regex: keep full list
    }
  }

  return sortEntries(next, sortBy, sortAsc);
}

export type SelectionNavKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

export function getNextSelectionIndex(
  current: number | null,
  totalEntries: number,
  key: SelectionNavKey,
): number | null {
  if (totalEntries <= 0) return null;

  switch (key) {
    case "ArrowDown":
      return current === null ? 0 : Math.min(current + 1, totalEntries - 1);
    case "ArrowUp":
      return current === null ? totalEntries - 1 : Math.max(current - 1, 0);
    case "Home":
      return 0;
    case "End":
      return totalEntries - 1;
    default:
      return current;
  }
}
