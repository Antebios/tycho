import { describe, expect, it } from "vitest";
import { normalizeComparisonLibrary } from "../../src/mainview/utils/comparisonLibrary";
import { effectiveLevel, normalizeComparisonSettings, opensDetached, resolveComparison, visibleComparisonActions } from "../../src/mainview/utils/comparisonActions";

const a = { path: "/left/a", isDirectory: false };
const b = { path: "/right/b", isDirectory: false };
const c = { path: "/right/c", isDirectory: false };
const base = {
  left: [a], right: [b], focused: "secondary" as const,
  leftFolder: "/left", rightFolder: "/right",
};

describe("comparison routing", () => {
  it("retains valid per-profile desktop limits and rejects invalid imported values", () => {
    expect(normalizeComparisonSettings({ textFileKiB: 8192, textLines: 100000 }))
      .toMatchObject({ textFileKiB: 8192, textLines: 100000 });
    for (const limits of [{ textFileKiB: 8193, textLines: 100001 }, { textFileKiB: 0, textLines: 1.5 }]) {
      expect(normalizeComparisonSettings(limits)).toMatchObject({ textFileKiB: 2048, textLines: 25000 });
    }
  });

  it("keeps only bounded local recipes and rejects partial workspaces and remote inputs", () => {
    const options = { mode: "table", align: "fast", rules: "strict", table: { delimiter: "tab", keys: [1], header: true } };
    const recipe = { ...options, paths: ["/left/a", "/right/b"] };
    const bad = { ...recipe, paths: ["https://example.test/a", "/b"] };
    const session = { kind: "session", name: "Audit", locked: true, tabs: [recipe] };
    expect(normalizeComparisonLibrary([
      { ...session, tabs: [{ ...recipe, contents: "private", grant: true, outcome: {} }] },
      { ...session, name: "audit", locked: false },
      { ...session, name: "Remote", tabs: [bad] },
      { ...session, kind: "workspace", tabs: [recipe, bad] },
      { ...session, kind: "workspace", tabs: Array(13).fill(recipe) },
      { ...session, name: "Keys", tabs: [{ ...recipe, table: { ...options.table, keys: [64] } }] },
      { kind: "preset", name: "TSV", options: recipe },
    ])).toEqual([session, { kind: "preset", name: "TSV", options }]);
  });

  it("keeps format pins across a temporary Light downgrade and resolves their original pair", () => {
    const { pins } = normalizeComparisonSettings({ pins: ["hex", "quick", "text", "table", "picture", "patch", "folders"] });
    expect(visibleComparisonActions(pins, false)).toEqual(["quick", "folders"]);
    expect(visibleComparisonActions(pins, true)).toEqual(["hex", "quick", "text", "table", "picture", "patch", "folders"]);
    expect(resolveComparison(base, "picture")).toEqual({ kind: "pair", paths: [a.path, b.path] });
    expect(resolveComparison(base, "table")).toEqual({ kind: "pair", paths: [a.path, b.path] });
    expect(resolveComparison(base, "hex")).toEqual({ kind: "pair", paths: [a.path, b.path] });
    expect(resolveComparison({ ...base, left: [], right: [] }, "hex")).toBeUndefined();
  });

  it("only follows the last successful placement in remember mode", () => {
    const previous = normalizeComparisonSettings({ level: "standard" });
    expect(opensDetached(previous)).toBe(false);
    expect(opensDetached({ ...previous, placement: "separate" })).toBe(true);
    expect(opensDetached({ ...previous, lastPlacement: "separate" })).toBe(false);
    expect(opensDetached({ ...previous, placement: "remember", lastPlacement: "separate" })).toBe(true);
    expect(opensDetached(normalizeComparisonSettings({ placement: "remember", lastPlacement: "untrusted" }))).toBe(false);
  });
  it("limits the effective level to released capabilities but follows future releases only on recommended", () => {
    expect(effectiveLevel("full", "standard")).toBe("standard");
    expect(effectiveLevel("standard", "full")).toBe("standard");
    expect(effectiveLevel("recommended", "full")).toBe("full");
    expect(effectiveLevel("light", "standard")).toBe("light");
  });

  it("keeps physical order and prioritizes a focused pair over a lone opposite selection", () => {
    expect(resolveComparison(base, "smart")).toEqual({ kind: "pair", paths: [a.path, b.path] });
    expect(resolveComparison({ ...base, right: [b, c] }, "smart")).toEqual({ kind: "pair", paths: [b.path, c.path] });
    expect(resolveComparison({ ...base, left: [] }, "smart")).toEqual({
      kind: "counterpart", source: b.path, directory: "/left", sourceLeft: false,
    });
  });

  it("does not switch a fixed action or treat subfolders as file inputs", () => {
    const mixed = { ...base, left: [{ ...a, isDirectory: true }] };
    expect(resolveComparison(mixed, "smart")).toEqual({ kind: "folders" });
    expect(resolveComparison(mixed, "files")).toBeUndefined();
    expect(resolveComparison(base, "folders")).toEqual({ kind: "folders" });
    expect(resolveComparison({ ...base, left: [], right: [] }, "quick")).toBeUndefined();
    expect(resolveComparison({ ...base, left: [], leftFolder: null }, "smart")).toBeUndefined();
  });
});
