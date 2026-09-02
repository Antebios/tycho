import { describe, expect, it } from "vitest";
import {
  isContextMenuExperience,
  isProviderPresentationOverride,
  resolveProviderPresentation,
  type ActionProviderCapability,
} from "../../src/mainview/utils/actionProviderTypes";

const WINDOWS_CAPABILITY: ActionProviderCapability = {
  id: "windows-shell",
  label: "Windows Shell",
  available: true,
  supportedPresentations: ["inline", "submenu", "native", "hidden"],
  defaultPresentation: "native",
};

describe("action provider presentation guards", () => {
  it("accepts only the three user-selectable experiences", () => {
    for (const value of ["tycho-rendered", "native", "hybrid"]) {
      expect(isContextMenuExperience(value)).toBe(true);
    }
    expect(isContextMenuExperience("translated")).toBe(false);
  });

  it("accepts inheritance and provider presentation overrides", () => {
    for (const value of [
      "inherit",
      "inline",
      "submenu",
      "native",
      "hidden",
    ]) {
      expect(isProviderPresentationOverride(value)).toBe(true);
    }
    expect(isProviderPresentationOverride("hybrid")).toBe(false);
  });
});

describe("resolveProviderPresentation", () => {
  it.each([
    ["tycho-rendered", "inline"],
    ["native", "native"],
    ["hybrid", "inline"],
  ] as const)("maps %s experience to %s", (experience, expected) => {
    expect(
      resolveProviderPresentation({
        experience,
        override: "inherit",
        capability: WINDOWS_CAPABILITY,
      }),
    ).toBe(expected);
  });

  it("honors a supported per-provider override", () => {
    expect(
      resolveProviderPresentation({
        experience: "native",
        override: "submenu",
        capability: WINDOWS_CAPABILITY,
      }),
    ).toBe("submenu");
  });

  it("falls through capabilities when an override is unsupported", () => {
    expect(
      resolveProviderPresentation({
        experience: "native",
        override: "native",
        capability: {
          ...WINDOWS_CAPABILITY,
          id: "kde-services",
          label: "KDE Services",
          supportedPresentations: ["inline", "submenu", "hidden"],
          defaultPresentation: "submenu",
        },
      }),
    ).toBe("submenu");
  });

  it("falls back to a rendered mode after native-host failure", () => {
    expect(
      resolveProviderPresentation({
        experience: "native",
        override: "inherit",
        capability: WINDOWS_CAPABILITY,
        nativeFailed: true,
      }),
    ).toBe("submenu");
  });

  it("keeps explicitly hidden and unavailable providers hidden", () => {
    expect(
      resolveProviderPresentation({
        experience: "hybrid",
        override: "hidden",
        capability: WINDOWS_CAPABILITY,
      }),
    ).toBe("hidden");
    expect(
      resolveProviderPresentation({
        experience: "hybrid",
        override: "inherit",
        capability: { ...WINDOWS_CAPABILITY, available: false },
      }),
    ).toBe("hidden");
  });
});
