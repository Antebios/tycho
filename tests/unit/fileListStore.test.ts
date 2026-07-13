import { describe, it, expect } from "vitest";
import {
  formatSize,
  formatModified,
} from "../../src/mainview/utils/formatters";

// UT-STORE-004
describe("formatSize", () => {
  it("formats bytes under 1024 as plain bytes", () => {
    expect(formatSize(0)).toBe("0 B");
    expect(formatSize(512)).toBe("512 B");
    expect(formatSize(1023)).toBe("1023 B");
  });

  it("formats exactly 1 KB", () => {
    expect(formatSize(1024)).toBe("1.0 KB");
  });

  it("formats fractional KB", () => {
    expect(formatSize(1536)).toBe("1.5 KB");
  });

  it("formats exactly 1 MB", () => {
    expect(formatSize(1024 * 1024)).toBe("1.0 MB");
  });

  it("formats exactly 1 GB", () => {
    expect(formatSize(1024 * 1024 * 1024)).toBe("1.0 GB");
  });

  it("stops at GB and does not use TB", () => {
    // 2 TB expressed in bytes — should show as large GB, not roll over to TB
    const twoTB = 2 * 1024 * 1024 * 1024 * 1024;
    const result = formatSize(twoTB);
    expect(result).toMatch(/GB$/);
  });
});

// UT-STORE-005
describe("formatModified", () => {
  it('returns "—" for timestamp 0', () => {
    expect(formatModified(0)).toBe("—");
  });

  it("returns a non-empty string for a valid Unix timestamp", () => {
    // Unix epoch for Jan 1, 2025 00:00:00 UTC
    const result = formatModified(1735689600);
    expect(result).toBeTruthy();
    expect(result).not.toBe("—");
  });

  it("includes the year in the formatted output", () => {
    // ts = seconds since epoch for some date in 2024
    const result = formatModified(1700000000); // ~Nov 14 2023
    expect(result).toMatch(/202[34]/);
  });
});
