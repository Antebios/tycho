import { describe, expect, it } from "vitest";
import {
  parseDateToEpochSeconds,
  parseSizeToBytes,
} from "../../src/mainview/utils/searchFilterHelpers";

describe("parseSizeToBytes", () => {
  it("returns undefined for blank input", () => {
    expect(parseSizeToBytes("", "MB")).toBeUndefined();
    expect(parseSizeToBytes("   ", "MB")).toBeUndefined();
  });

  it("returns undefined for invalid or negative input", () => {
    expect(parseSizeToBytes("abc", "KB")).toBeUndefined();
    expect(parseSizeToBytes("-5", "KB")).toBeUndefined();
  });

  it("converts bytes directly", () => {
    expect(parseSizeToBytes("512", "B")).toBe(512);
  });

  it("converts KB/MB/GB using binary multipliers", () => {
    expect(parseSizeToBytes("1", "KB")).toBe(1024);
    expect(parseSizeToBytes("2", "MB")).toBe(2 * 1024 * 1024);
    expect(parseSizeToBytes("1", "GB")).toBe(1024 * 1024 * 1024);
  });

  it("rounds fractional results to whole bytes", () => {
    expect(parseSizeToBytes("1.5", "KB")).toBe(1536);
  });
});

describe("parseDateToEpochSeconds", () => {
  it("returns undefined for blank input", () => {
    expect(parseDateToEpochSeconds("", "start")).toBeUndefined();
  });

  it("returns undefined for invalid input", () => {
    expect(parseDateToEpochSeconds("not-a-date", "start")).toBeUndefined();
  });

  it("resolves 'start' boundary to 00:00:00 local time", () => {
    const seconds = parseDateToEpochSeconds("2024-06-01", "start");
    expect(seconds).toBeDefined();
    const date = new Date(seconds! * 1000);
    expect(date.getHours()).toBe(0);
    expect(date.getMinutes()).toBe(0);
    expect(date.getSeconds()).toBe(0);
  });

  it("resolves 'end' boundary to 23:59:59 local time", () => {
    const seconds = parseDateToEpochSeconds("2024-06-01", "end");
    expect(seconds).toBeDefined();
    const date = new Date(seconds! * 1000);
    expect(date.getHours()).toBe(23);
    expect(date.getMinutes()).toBe(59);
    expect(date.getSeconds()).toBe(59);
  });

  it("produces a 'before' bound after the matching 'after' bound for the same date", () => {
    const after = parseDateToEpochSeconds("2024-06-01", "start")!;
    const before = parseDateToEpochSeconds("2024-06-01", "end")!;
    expect(before).toBeGreaterThan(after);
  });
});
