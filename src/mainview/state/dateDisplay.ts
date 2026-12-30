import { createRoot, createSignal, onCleanup, createEffect } from "solid-js";
import { formatTimestamp } from "../utils/dateFormat";
import { settingsStore } from "./settingsStore";

// A minute clock keeps Relative dates current; it runs only while that format is selected.
const [now, setNow] = createSignal(Date.now());

createRoot(() => {
  createEffect(() => {
    if (settingsStore.state.dateFormat !== "relative") return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    onCleanup(() => clearInterval(timer));
  });
});

/** Formats a Unix timestamp (seconds) with the profile's date format. Reactive. */
export function formatEntryDate(timestamp: number): string {
  const format = settingsStore.state.dateFormat;
  return formatTimestamp(timestamp, format, format === "relative" ? now() : Date.now());
}
