import { describe, expect, it } from "vitest";
import { shouldShowCustomWindowControls } from "../../src/mainview/utils/windowControlsHelpers";
import type { WindowPlatformInfo } from "../../src/types/tauri.types";

const tiledLinux: WindowPlatformInfo = {
  platform: "linux",
  tiledCompositor: true,
};
const floatingLinux: WindowPlatformInfo = {
  platform: "linux",
  tiledCompositor: false,
};

describe("shouldShowCustomWindowControls", () => {
  it("hides controls on tiled Linux by default and honors overrides", () => {
    expect(shouldShowCustomWindowControls(tiledLinux, "auto")).toBe(false);
    expect(shouldShowCustomWindowControls(tiledLinux, "show")).toBe(true);
    expect(shouldShowCustomWindowControls(tiledLinux, "hide")).toBe(false);
  });

  it("shows controls by default on floating Linux and honors overrides", () => {
    expect(shouldShowCustomWindowControls(floatingLinux, "auto")).toBe(true);
    expect(shouldShowCustomWindowControls(floatingLinux, "show")).toBe(true);
    expect(shouldShowCustomWindowControls(floatingLinux, "hide")).toBe(false);
  });

  it("keeps Windows controls unchanged and uses native macOS controls", () => {
    expect(
      shouldShowCustomWindowControls(
        { platform: "windows", tiledCompositor: false },
        "hide",
      ),
    ).toBe(true);
    expect(
      shouldShowCustomWindowControls(
        { platform: "macos", tiledCompositor: false },
        "show",
      ),
    ).toBe(false);
    expect(shouldShowCustomWindowControls(null, "auto")).toBe(true);
  });
});
