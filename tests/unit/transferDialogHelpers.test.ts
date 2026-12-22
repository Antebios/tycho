import { describe, expect, it } from "vitest";
import { summarizeTransferSources } from "../../src/mainview/utils/transferDialogHelpers";

describe("summarizeTransferSources", () => {
  it("totals file sizes and caps the named chips", () => {
    const summary = summarizeTransferSources(
      [
        { name: "a.txt", isDirectory: false, size: 1024 },
        { name: "b.txt", isDirectory: false, size: 1024 },
        { name: "c.txt", isDirectory: false, size: 1024 },
      ],
      2,
    );
    expect(summary).toEqual({ shownNames: ["a.txt", "b.txt"], hiddenCount: 1, sizeLabel: "3.0 KB" });
  });

  it("counts calculated folder sizes and notes folders without one", () => {
    expect(
      summarizeTransferSources([
        { name: "a.txt", isDirectory: false, size: 2048 },
        { name: "src", isDirectory: true, size: 1024 },
        { name: "docs", isDirectory: true },
      ]).sizeLabel,
    ).toBe("3.0 KB + 1 folder");
    expect(
      summarizeTransferSources([
        { name: "src", isDirectory: true },
        { name: "docs", isDirectory: true },
      ]).sizeLabel,
    ).toBe("2 folders, size not calculated");
  });
});
