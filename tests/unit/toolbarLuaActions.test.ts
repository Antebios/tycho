import { describe, expect, it } from "vitest";
import {
  isToolbarLuaCommand,
  toolbarLuaCommandId,
} from "../../src/mainview/utils/toolbarLuaActions";

describe("toolbarLuaActions", () => {
  it("maps a toolbar item to a stable personal command", () => {
    expect(toolbarLuaCommandId("custom.button.2")).toBe(
      "personal.toolbar.custom.button.2",
    );
    expect(
      isToolbarLuaCommand(
        "custom.button.2",
        "personal.toolbar.custom.button.2",
      ),
    ).toBe(true);
  });

  it("rejects unsafe and overlong toolbar item IDs", () => {
    expect(toolbarLuaCommandId("../button")).toBeNull();
    expect(toolbarLuaCommandId("x".repeat(114))).toBeNull();
  });
});