import { describe, expect, it } from "vitest";
import {
  createDefaultMainToolbarConfig,
  moveMainToolbarCommand,
  normalizeMainToolbarConfig,
  toggleMainToolbarCommand,
  visibleMainToolbarCommands,
} from "../../src/mainview/utils/mainToolbarConfigHelpers";

describe("mainToolbarConfigHelpers", () => {
  it("uses every supported command in the default visible order", () => {
    const config = createDefaultMainToolbarConfig();

    expect(config.enabled).toBe(true);
    expect(config.displayMode).toBe("icon-only");
    expect(visibleMainToolbarCommands(config)).toEqual(config.order);
  });

  it("normalizes malformed configs while retaining every known command", () => {
    const normalized = normalizeMainToolbarConfig({
      enabled: false,
      displayMode: "icon-label",
      order: ["edit.copy", "bad", "edit.copy"],
      hidden: ["edit.delete", "bad", "edit.delete"],
    });

    expect(normalized).toMatchObject({
      enabled: false,
      displayMode: "icon-label",
      hidden: ["edit.delete"],
    });
    expect(normalized.order.slice(0, 2)).toEqual(["edit.copy", "file.newFile"]);
    expect(normalized.order).toHaveLength(
      createDefaultMainToolbarConfig().order.length,
    );
  });

  it("hides and restores commands without losing their place", () => {
    const initial = createDefaultMainToolbarConfig();
    const hidden = toggleMainToolbarCommand(initial, "edit.delete");

    expect(visibleMainToolbarCommands(hidden)).not.toContain("edit.delete");
    expect(toggleMainToolbarCommand(hidden, "edit.delete").order).toEqual(
      initial.order,
    );
  });

  it("moves commands within bounds", () => {
    const initial = createDefaultMainToolbarConfig();
    const moved = moveMainToolbarCommand(initial, "file.newFolder", "up");

    expect(moved.order.slice(0, 2)).toEqual(["file.newFolder", "file.newFile"]);
    expect(moveMainToolbarCommand(initial, "file.newFile", "up")).toBe(initial);
  });
});
