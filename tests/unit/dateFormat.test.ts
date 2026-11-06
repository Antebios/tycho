import { describe, expect, it } from "vitest";
import { formatTimestamp, isDateFormat } from "../../src/mainview/utils/dateFormat";
import { normalizeSettingsSnapshot } from "../../src/mainview/utils/settingsStoreHelpers";

const at = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);
const now = new Date("2026-11-05T12:00:00").getTime();

describe("formatTimestamp (Alpha UX R17)", () => {
  it("renders unknown timestamps as a dash in every format", () => {
    expect(formatTimestamp(0, "locale")).toBe("—");
    expect(formatTimestamp(0, "iso")).toBe("—");
    expect(formatTimestamp(0, "relative", now)).toBe("—");
  });

  it("formats ISO as local YYYY-MM-DD HH:mm", () => {
    expect(formatTimestamp(at("2026-03-04T05:06:00"), "iso")).toBe("2026-03-04 05:06");
  });

  it("formats the locale style with the given locale", () => {
    expect(formatTimestamp(at("2026-10-28T19:15:00"), "locale", now, "en-US")).toBe(
      "Oct 28, 2026, 07:15 PM",
    );
  });

  it("formats recent times relatively and older ones in the locale style", () => {
    expect(formatTimestamp(at("2026-11-05T11:59:40"), "relative", now, "en-US")).toBe("Just now");
    expect(formatTimestamp(at("2026-11-05T11:55:00"), "relative", now, "en-US")).toBe("5 minutes ago");
    expect(formatTimestamp(at("2026-11-05T09:00:00"), "relative", now, "en-US")).toBe("3 hours ago");
    expect(formatTimestamp(at("2026-11-04T10:00:00"), "relative", now, "en-US")).toBe("Yesterday");
    expect(formatTimestamp(at("2026-11-01T10:00:00"), "relative", now, "en-US")).toBe("4 days ago");
    expect(formatTimestamp(at("2026-10-01T10:00:00"), "relative", now, "en-US")).toBe(
      "Oct 1, 2026, 10:00 AM",
    );
    expect(formatTimestamp(at("2026-11-06T10:00:00"), "relative", now, "en-US")).toBe(
      "Nov 6, 2026, 10:00 AM",
    );
  });

  it("validates and normalizes the date format setting", () => {
    expect(isDateFormat("iso")).toBe(true);
    expect(isDateFormat("julian")).toBe(false);
    expect(normalizeSettingsSnapshot({ dateFormat: "relative" }).dateFormat).toBe("relative");
    expect(normalizeSettingsSnapshot({ dateFormat: "julian" }).dateFormat).toBe("locale");
    expect(normalizeSettingsSnapshot({}).dateFormat).toBe("locale");
  });

  it("normalizes the folder size mode, defaulting to on request", () => {
    expect(normalizeSettingsSnapshot({ folderSizeMode: "hover" }).folderSizeMode).toBe("hover");
    expect(normalizeSettingsSnapshot({ folderSizeMode: "always" }).folderSizeMode).toBe("manual");
    expect(normalizeSettingsSnapshot({}).folderSizeMode).toBe("manual");
  });
});
