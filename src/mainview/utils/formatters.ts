import { formatTimestamp } from "./dateFormat";

/** Format bytes to human-readable size (e.g., "2.5 MB") */
export function formatSize(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIdx = 0;

  while (size >= 1024 && unitIdx < units.length - 1) {
    size /= 1024;
    unitIdx++;
  }

  return `${size.toFixed(unitIdx === 0 ? 0 : 1)} ${units[unitIdx]}`;
}

/** Format a Unix timestamp (seconds) in the locale format (e.g., "Dec 1, 2024, 02:30 PM"). */
export function formatModified(timestamp: number): string {
  return formatTimestamp(timestamp, "locale");
}
