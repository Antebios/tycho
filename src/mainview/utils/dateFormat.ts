// Date display for file listings (Alpha UX R17). Pure so it can be unit tested.

export type DateFormat = "locale" | "iso" | "relative";

export const DATE_FORMATS: ReadonlyArray<{ value: DateFormat; label: string; example: string }> = [
  { value: "locale", label: "Locale", example: "Oct 28, 2026, 7:15 PM" },
  { value: "iso", label: "ISO", example: "2026-10-28 19:15" },
  { value: "relative", label: "Relative", example: "3 hours ago" },
];

export function isDateFormat(value: unknown): value is DateFormat {
  return value === "locale" || value === "iso" || value === "relative";
}

const pad = (value: number) => String(value).padStart(2, "0");

function formatLocale(date: Date, locale?: string): string {
  return date.toLocaleString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatIso(date: Date): string {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Just now", "5 minutes ago", "Yesterday", ..., then the locale date after a week. */
function formatRelative(date: Date, now: number, locale?: string): string {
  const elapsed = now - date.getTime();
  if (elapsed < 0 || elapsed >= 7 * DAY) return formatLocale(date, locale);
  if (elapsed < MINUTE) return "Just now";
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (elapsed < HOUR) return relative.format(-Math.floor(elapsed / MINUTE), "minute");
  if (elapsed < DAY) return relative.format(-Math.floor(elapsed / HOUR), "hour");
  const days = Math.floor(elapsed / DAY);
  const text = relative.format(-days, "day");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Formats a Unix timestamp in seconds; 0 means "unknown" and renders as "—". */
export function formatTimestamp(
  timestamp: number,
  format: DateFormat,
  now: number = Date.now(),
  locale?: string,
): string {
  if (!timestamp) return "—";
  const date = new Date(timestamp * 1000);
  switch (format) {
    case "iso":
      return formatIso(date);
    case "relative":
      return formatRelative(date, now, locale);
    default:
      return formatLocale(date, locale);
  }
}
