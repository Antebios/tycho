import { describe, expect, it } from "vitest";
import {
  addMainToolbarItem,
  createDefaultMainToolbarConfig,
  duplicateMainToolbarItem,
  isValidMainToolbarConfig,
  moveMainToolbarItem,
  normalizeMainToolbarConfig,
  previewMainToolbarTemplate,
  removeMainToolbarItem,
  updateMainToolbarItem,
  validateMainToolbarConfig,
  createDefaultPaneActionBarConfig,
  normalizePaneActionBarConfig,
  usesSplitVariables,
  type MainToolbarAction,
} from "../../src/mainview/utils/mainToolbarConfigHelpers";

describe("mainToolbarConfigHelpers", () => {
  it("uses the developer default layout with separated groups", () => {
    const config = createDefaultMainToolbarConfig();

    expect(config.schemaVersion).toBe(2);
    expect(config.enabled).toBe(true);
    expect(config.displayMode).toBe("iconOnly");
    expect(
      config.items.map((item) =>
        item.kind === "button" && item.action.kind === "tychoCommand"
          ? item.action.commandId
          : item.kind,
      ),
    ).toEqual([
      "file.newFolder", "file.newFile", "separator",
      "edit.copyTo", "edit.moveTo", "separator",
      "terminal.openHere", "developer.openInVSCode", "separator",
      "edit.rename", "edit.delete", "separator",
      "view.swapPanes",
    ]);
    expect(validateMainToolbarConfig(config)).toEqual([]);
  });

  it("migrates legacy configs with only the legacy commands", () => {
    const normalized = normalizeMainToolbarConfig({ enabled: true, order: [], hidden: [] });
    expect(normalized.items.map((item) => item.id)).toEqual([
      "command.file.newFile", "command.file.newFolder", "command.file.refresh",
      "command.edit.rename", "command.edit.delete", "command.edit.copy",
      "command.edit.cut", "command.edit.paste", "command.view.toggleSplit",
    ]);
  });

  it("migrates the legacy flat config once without restoring hidden commands", () => {
    const normalized = normalizeMainToolbarConfig({
      enabled: false,
      displayMode: "icon-label",
      order: ["edit.copy", "bad", "edit.copy"],
      hidden: ["edit.delete", "bad", "edit.delete"],
    });

    expect(normalized.schemaVersion).toBe(2);
    expect(normalized.displayMode).toBe("iconAndLabel");
    expect(normalized.items[0]).toMatchObject({
      kind: "button",
      label: "Copy",
      action: { kind: "tychoCommand", commandId: "edit.copy" },
    });
    expect(
      normalized.items.some(
        (item) =>
          item.kind === "button" &&
          item.action.kind === "tychoCommand" &&
          item.action.commandId === "edit.delete",
      ),
    ).toBe(false);
    expect(normalizeMainToolbarConfig(normalized)).toEqual(normalized);
  });

  it("normalizes recursive schema values and drops invalid branches", () => {
    const normalized = normalizeMainToolbarConfig({
      schemaVersion: 1,
      enabled: true,
      displayMode: "iconAndLabel",
      items: [
        {
          kind: "menu",
          id: "tools",
          label: "Tools",
          icon: "tools",
          enabled: true,
          children: [
            {
              kind: "separator",
              id: "tools.separator",
            },
            {
              kind: "button",
              id: "tools.plugin",
              label: "Plugin action",
              icon: null,
              enabled: false,
              action: {
                kind: "pluginCommand",
                commandId: "sample.format",
              },
            },
          ],
        },
        { kind: "separator", id: "tools.separator" },
      ],
    });

    expect(normalized.items).toHaveLength(1);
    expect(normalized.items[0]).toMatchObject({
      kind: "menu",
      children: [{ kind: "separator" }, { kind: "button", enabled: false }],
    });
    expect(validateMainToolbarConfig(normalized)).toEqual([]);
  });

  it("preserves a full-set toolbar icon through normalization", () => {
    const normalized = normalizeMainToolbarConfig({
      schemaVersion: 1,
      enabled: true,
      displayMode: "iconOnly",
      items: [
        {
          kind: "button",
          id: "custom.compare",
          label: "Compare",
          icon: "raw.codicon-full.diff-multiple",
          enabled: true,
          action: { kind: "tychoCommand", commandId: "custom.compare" },
        },
      ],
    });

    expect(normalized.items[0]).toMatchObject({
      icon: "raw.codicon-full.diff-multiple",
    });
    expect(validateMainToolbarConfig(normalized)).toEqual([]);
  });

  it("recovers malformed recursive data while preserving portable unknown targets", () => {
    const normalized = normalizeMainToolbarConfig({
      schemaVersion: 1,
      enabled: true,
      displayMode: "iconOnly",
      items: [
        {
          kind: "button",
          id: "future.command",
          label: "Future command",
          icon: "tools",
          enabled: true,
          action: { kind: "tychoCommand", commandId: "future.extension.command" },
        },
        {
          kind: "button",
          id: "portable.executable",
          label: "Portable executable",
          icon: null,
          enabled: true,
          action: {
            kind: "executable",
            executables: {
              windows: "C:\\Tools\\portable.exe",
              linux: "/opt/portable/tool",
              macos: "/Applications/Portable.app/Contents/MacOS/portable",
            },
            arguments: ["${activePath}"],
            workingDirectory: null,
          },
        },
        {
          kind: "menu",
          id: "broken.menu",
          label: "Broken",
          icon: null,
          enabled: true,
          children: [
            { kind: "button", id: "broken.child", label: "", icon: null, enabled: true },
          ],
        },
      ],
    });

    expect(normalized.items).toHaveLength(3);
    expect(normalized.items[0]).toMatchObject({
      id: "future.command",
      action: { kind: "tychoCommand", commandId: "future.extension.command" },
    });
    expect(normalized.items[1]).toMatchObject({
      id: "portable.executable",
      action: {
        executables: {
          windows: "C:\\Tools\\portable.exe",
          linux: "/opt/portable/tool",
          macos: "/Applications/Portable.app/Contents/MacOS/portable",
        },
      },
    });
    expect(normalized.items[2]).toMatchObject({
      id: "broken.menu",
      children: [],
    });
    expect(validateMainToolbarConfig(normalized)).toEqual([]);
  });

  it("validates exact imported structure independent of property order", () => {
    const config = createDefaultMainToolbarConfig();
    const reordered = {
      items: config.items,
      displayMode: config.displayMode,
      enabled: config.enabled,
      schemaVersion: config.schemaVersion,
    };

    expect(isValidMainToolbarConfig(reordered)).toBe(true);
    expect(isValidMainToolbarConfig({ ...reordered, unsupported: true })).toBe(false);
  });

  it("adds, updates, moves, duplicates, and removes nested items immutably", () => {
    const initial = createDefaultMainToolbarConfig();
    const withMenu = addMainToolbarItem(initial, null, {
      kind: "menu",
      id: "custom",
      label: "Custom",
      icon: "tools",
      enabled: true,
      children: [],
    });
    const withChild = addMainToolbarItem(withMenu, "custom", {
      kind: "separator",
      id: "custom.separator",
    });
    const updated = updateMainToolbarItem(withChild, "custom", (item) =>
      item.kind === "menu" ? { ...item, label: "Utilities" } : item,
    );
    const duplicated = duplicateMainToolbarItem(updated, "custom");
    const duplicate = duplicated.items.at(-1);

    expect(initial.items).toHaveLength(13);
    expect(updated.items.at(-1)).toMatchObject({
      kind: "menu",
      label: "Utilities",
      children: [{ id: "custom.separator" }],
    });
    expect(duplicate).toMatchObject({ kind: "menu", label: "Utilities copy" });
    expect(duplicate?.id).not.toBe("custom");
    expect(
      duplicate?.kind === "menu" ? duplicate.children[0].id : undefined,
    ).not.toBe("custom.separator");

    const moved = moveMainToolbarItem(duplicated, duplicate!.id, "up");
    expect(moved.items.at(-2)?.id).toBe(duplicate!.id);
    expect(removeMainToolbarItem(moved, "custom").items).toHaveLength(14);
  });

  it("rejects additions beyond three menu levels", () => {
    const config = normalizeMainToolbarConfig({
      schemaVersion: 1,
      enabled: true,
      displayMode: "iconOnly",
      items: [
        {
          kind: "menu",
          id: "one",
          label: "One",
          icon: null,
          enabled: true,
          children: [
            {
              kind: "menu",
              id: "two",
              label: "Two",
              icon: null,
              enabled: true,
              children: [
                {
                  kind: "menu",
                  id: "three",
                  label: "Three",
                  icon: null,
                  enabled: true,
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    });
    const withLeaf = addMainToolbarItem(config, "three", {
      kind: "separator",
      id: "allowed",
    });

    expect(JSON.stringify(withLeaf)).toContain("allowed");
    expect(addMainToolbarItem(config, "three", {
      kind: "menu", id: "four", children: [], enabled: true, label: "Four", icon: null,
    })).toBe(config);
    expect(validateMainToolbarConfig(config)).toEqual([]);
  });

  it("round-trips exact alternate gestures and rejects ambiguous or reserved bindings", () => {
    const base = createDefaultMainToolbarConfig();
    const first = base.items[0];
    if (first.kind !== "button") throw Error("Missing default button");
    const action = { kind: "folder" as const, path: "/tmp/files" };
    const candidate = (...slots: string[]) => ({
      ...base, items: [{ ...first, bindings: slots.map(slot => ({ slot, action })) }],
    });
    expect(isValidMainToolbarConfig(candidate("middle", "primary+control+shift"))).toBe(true);
    for (const slots of [["middle", "middle"], ["primary"], ["right"], ["primary+shift+control"]]) {
      expect(isValidMainToolbarConfig(candidate(...slots))).toBe(false);
    }
  });

  it("keeps the first 256 valid items and drops additional imported items", () => {
    const normalized = normalizeMainToolbarConfig({
      schemaVersion: 1,
      enabled: true,
      displayMode: "iconOnly",
      items: Array.from({ length: 257 }, (_, index) => ({
        kind: "button",
        id: `item.${index}`,
        label: `Item ${index}`,
        icon: "refresh",
        enabled: true,
        action: { kind: "tychoCommand", commandId: "file.refresh" },
      })),
    });

    expect(normalized.items).toHaveLength(256);
    expect(normalized.items.at(-1)).toMatchObject({ id: "item.255" });
    expect(validateMainToolbarConfig(normalized)).toEqual([]);
  });

  it("reports invalid executable templates without mutating the configuration", () => {
    const initial = createDefaultMainToolbarConfig();
    const invalidItem = {
      kind: "button",
      id: "run.tool",
      label: "Run tool",
      icon: "tools",
      enabled: true,
      action: {
        kind: "executable",
        executables: { windows: "C:\\Tools\\tool.exe" },
        arguments: ["prefix-${selectedPaths}"],
        workingDirectory: "${selectedPaths}",
      },
    } as const;
    const config = {
      ...initial,
      items: [...initial.items, invalidItem],
    };

    expect(validateMainToolbarConfig(config)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ itemId: "run.tool", field: "arguments" }),
        expect.objectContaining({
          itemId: "run.tool",
          field: "workingDirectory",
        }),
      ]),
    );
    expect(addMainToolbarItem(initial, null, invalidItem)).toBe(initial);
  });
});

describe("previewMainToolbarTemplate", () => {
  it("uses POSIX sample paths on Linux and macOS", () => {
    expect(previewMainToolbarTemplate("${selectedPaths}", "linux")).toBe(
      "/home/user/workspace/example.txt, /home/user/workspace/notes.md",
    );
    expect(previewMainToolbarTemplate("${activePath}", "linux")).toBe("/home/user/workspace");
    expect(previewMainToolbarTemplate("${targetPath}", "macos")).toBe("/Volumes/Target");
    expect(previewMainToolbarTemplate("${selectedPath}", "macos")).toBe(
      "/Users/user/Workspace/example.txt",
    );
  });

  it("keeps Windows sample paths and escaped templates on Windows", () => {
    expect(previewMainToolbarTemplate("${selectedPath}", "windows")).toBe(
      "C:\\Workspace\\example.txt",
    );
    expect(previewMainToolbarTemplate("$${activePath} ${unknown}", "linux")).toBe(
      "${activePath} ${unknown}",
    );
  });
});

describe("Pane Action Bar configuration (Alpha UX R22)", () => {
  it("defaults to transfers, pane actions, and comparison, with the bar on", () => {
    const config = createDefaultPaneActionBarConfig();
    expect(config.enabled).toBe(true);
    const commandIds = config.items.map((item) =>
      item.kind === "button" && item.action.kind === "tychoCommand" ? item.action.commandId : item.kind,
    );
    expect(commandIds).toEqual([
      "panes.copyForward", "panes.copyBack", "panes.moveForward", "panes.moveBack", "separator",
      "view.swapPanes", "view.mirrorPane", "separator",
      "panes.compareFolders", "panes.compareFiles", "panes.selectSameNames", "panes.synchronize",
    ]);
    expect(isValidMainToolbarConfig(config)).toBe(true);
  });

  it("falls back to the defaults beyond the 64-item limit", () => {
    const tooMany = {
      ...createDefaultPaneActionBarConfig(),
      items: Array.from({ length: 65 }, (_, index) => ({ kind: "separator", id: `separator.${index}` })),
    };
    expect(normalizePaneActionBarConfig(tooMany)).toEqual(createDefaultPaneActionBarConfig());
    const custom = { ...createDefaultPaneActionBarConfig(), enabled: false };
    expect(normalizePaneActionBarConfig(custom).enabled).toBe(false);
  });

  it("keeps a detached launch mode and detects two-pane variables", () => {
    const action: MainToolbarAction = {
      kind: "executable",
      executables: { linux: "/usr/bin/bcompare" },
      arguments: ["${leftPath}", "${rightPath}"],
      workingDirectory: null,
      launch: "detached",
    };
    const config = normalizeMainToolbarConfig({
      schemaVersion: 1,
      enabled: true,
      displayMode: "iconOnly",
      items: [{ kind: "button", id: "bc", label: "Beyond Compare", icon: null, enabled: true, action }],
    });
    const item = config.items[0];
    expect(item.kind === "button" && item.action).toEqual(action);
    expect(usesSplitVariables(action)).toBe(true);
    expect(usesSplitVariables({ ...action, arguments: ["${selectedPath}"] })).toBe(false);
    expect(previewMainToolbarTemplate("${leftPath}|${rightPath}", "linux")).toBe(
      "/home/user/workspace|/mnt/target",
    );
  });
});
