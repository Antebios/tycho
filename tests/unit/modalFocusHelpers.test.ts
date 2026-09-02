import { describe, expect, it } from "vitest";
import {
  nextModalFocusIndex,
  trapModalFocus,
} from "../../src/mainview/utils/modalFocusHelpers";

describe("nextModalFocusIndex", () => {
  it("returns null when a dialog has no focusable controls", () => {
    expect(nextModalFocusIndex(0, -1, false)).toBeNull();
  });

  it("moves forward and wraps from the last control", () => {
    expect(nextModalFocusIndex(3, 0, false)).toBe(1);
    expect(nextModalFocusIndex(3, 2, false)).toBe(0);
  });

  it("moves backward and wraps from the first control", () => {
    expect(nextModalFocusIndex(3, 1, true)).toBe(0);
    expect(nextModalFocusIndex(3, 0, true)).toBe(2);
  });

  it("chooses a boundary when focus was outside the dialog", () => {
    expect(nextModalFocusIndex(3, -1, false)).toBe(0);
    expect(nextModalFocusIndex(3, -1, true)).toBe(2);
  });

  it("traps Tab and Shift+Tab within dialog controls", () => {
    const dialog = document.createElement("div");
    const first = document.createElement("button");
    const second = document.createElement("button");
    dialog.append(first, second);
    document.body.append(dialog);

    second.focus();
    const tab = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
    expect(trapModalFocus(tab, dialog)).toBe(true);
    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);

    const shiftTab = new KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey: true,
      cancelable: true,
    });
    expect(trapModalFocus(shiftTab, dialog)).toBe(true);
    expect(document.activeElement).toBe(second);
    dialog.remove();
  });
});
