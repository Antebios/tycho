import { describe, expect, it } from "vitest";
import { computeManageAttention } from "../../src/mainview/utils/manageAttentionHelpers";

const calm = {
  personalLuaNeedsApproval: false,
  packagedLuaNeedingApproval: 0,
  extensionError: null,
  iconThemeError: null,
};

describe("computeManageAttention", () => {
  it("is empty when nothing needs action", () => {
    expect(computeManageAttention(calm)).toEqual({});
  });

  it("points Lua approvals and extension failures at Extensions", () => {
    expect(
      computeManageAttention({ ...calm, personalLuaNeedsApproval: true, packagedLuaNeedingApproval: 2 }),
    ).toEqual({
      extensions:
        "Your personal Lua script is waiting for capability approval. 2 Lua packages are waiting for capability approval.",
    });
    expect(computeManageAttention({ ...calm, extensionError: "Could not load" }).extensions).toBe(
      "Installed extensions could not be loaded.",
    );
  });

  it("points an icon theme failure at Themes", () => {
    expect(computeManageAttention({ ...calm, iconThemeError: "invalid" })).toEqual({
      themes: "An icon theme failed to load.",
    });
  });
});
