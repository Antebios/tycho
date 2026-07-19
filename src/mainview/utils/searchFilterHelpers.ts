import type { SearchEntryType } from "../../types/tauri.types";

/** Units offered by the Search panel's size-range filter inputs. */
export type SizeUnit = "B" | "KB" | "MB" | "GB";

export const SIZE_UNIT_MULTIPLIERS: Record<SizeUnit, number> = {
  B: 1,
  KB: 1024,
  MB: 1024 * 1024,
  GB: 1024 * 1024 * 1024,
};

export const SIZE_UNITS: SizeUnit[] = ["B", "KB", "MB", "GB"];

export const SEARCH_ENTRY_TYPES: { value: SearchEntryType; label: string }[] = [
  { value: "any", label: "Files & folders" },
  { value: "files", label: "Files only" },
  { value: "directories", label: "Folders only" },
];

/**
 * Parses a raw size-filter input (as typed by the user, in `unit`) into a
 * whole number of bytes for the `search_workspace` request. Returns
 * `undefined` for blank/invalid/negative input, meaning "no bound set".
 */
export function parseSizeToBytes(
  value: string,
  unit: SizeUnit,
): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return Math.round(parsed * SIZE_UNIT_MULTIPLIERS[unit]);
}

/**
 * Parses a `<input type="date">` value (`YYYY-MM-DD`) into Unix seconds.
 * `boundary` selects whether the date represents the very start (00:00:00,
 * used for "after"/"since" bounds) or very end (23:59:59, used for
 * "before"/"until" bounds) of that calendar day, so picking the same date
 * for both an "after" and "before" filter includes the whole day. Returns
 * `undefined` for blank/invalid input.
 */
export function parseDateToEpochSeconds(
  value: string,
  boundary: "start" | "end",
): number | undefined {
  if (!value) return undefined;
  const suffix = boundary === "start" ? "T00:00:00" : "T23:59:59";
  const ms = new Date(`${value}${suffix}`).getTime();
  if (Number.isNaN(ms)) return undefined;
  return Math.floor(ms / 1000);
}

/** Formats a byte count for display in search result rows (e.g. "1.4 MB"). */
export { formatSize as formatResultSize } from "./formatters";
