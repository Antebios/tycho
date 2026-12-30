import { describe, expect, it } from "vitest";
import { insertLuaSnippet } from "../../src/mainview/utils/luaEditorHelpers";

describe("luaEditorHelpers", () => {
  it("inserts a context field at the cursor", () => {
    expect(insertLuaSnippet("return ", 7, 7, "context.selectionCount")).toEqual({
      value: "return context.selectionCount",
      caret: 29,
    });
  });

  it("replaces the selected text and clamps stale selection offsets", () => {
    expect(insertLuaSnippet("return old", 7, 99, "context.focusedPane")).toEqual({
      value: "return context.focusedPane",
      caret: 26,
    });
  });
});