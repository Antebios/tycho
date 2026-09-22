/**
 * Encodes an icon from a "full" icon set (see `iconThemes/fullIconSets.ts`) as
 * a toolbar-safe identifier.
 *
 * Toolbar icon values are validated and persisted as a plain
 * `[A-Za-z0-9._-]` identifier (see `IDENTIFIER_PATTERN` in
 * `mainToolbarConfigHelpers.ts`), so an `iconify://prefix:name` reference
 * cannot be stored as-is — its `:` and `/` characters would fail validation
 * and drop the item on import. This encodes the same information using only
 * `.` as a separator instead.
 */

const RAW_ICON_PREFIX = "raw.";
const RAW_ICON_PATTERN = /^raw\.([a-z0-9-]+)\.([a-z0-9-]+)$/;

export function encodeRawIconId(setId: string, name: string): string {
  return `${RAW_ICON_PREFIX}${setId}.${name}`;
}

export function parseRawIconId(value: string): { setId: string; name: string } | null {
  const match = RAW_ICON_PATTERN.exec(value);
  return match ? { setId: match[1], name: match[2] } : null;
}
