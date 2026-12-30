import { describe, expect, it } from "vitest";
import {
  encodeRawIconId,
  parseRawIconId,
} from "../../src/mainview/utils/rawIconId";

describe("rawIconId", () => {
  it("round-trips supported full-set icon identifiers", () => {
    const encoded = encodeRawIconId("codicon-full", "diff-multiple");

    expect(encoded).toBe("raw.codicon-full.diff-multiple");
    expect(parseRawIconId(encoded)).toEqual({
      setId: "codicon-full",
      name: "diff-multiple",
    });
  });

  it.each([
    "question",
    "raw.codicon-full",
    "raw.codicon-full.diff.multiple",
    "raw.Codicon-full.diff",
    "raw.codicon_full.diff",
    "raw.codicon-full.diff/multiple",
  ])("rejects malformed identifiers: %s", (value) => {
    expect(parseRawIconId(value)).toBeNull();
  });
});