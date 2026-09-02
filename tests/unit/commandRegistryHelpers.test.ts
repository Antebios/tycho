import { describe, expect, it } from "vitest";
import {
  findCommandInList,
  listEnabledCommands,
  removeCommandFromList,
  upsertCommandList,
  type Command,
} from "../../src/mainview/utils/commandRegistryHelpers";

function makeCommand(overrides: Partial<Command> = {}): Command {
  return {
    id: "file.copy",
    label: "Copy",
    category: "File",
    handler: () => {},
    ...overrides,
  };
}

describe("commandRegistryHelpers", () => {
  it("adds a new command to an empty list", () => {
    const command = makeCommand();
    const result = upsertCommandList([], command);
    expect(result).toEqual([command]);
  });

  it("overwrites an existing command with the same id instead of duplicating", () => {
    const original = makeCommand({ label: "Copy" });
    const updated = makeCommand({ label: "Copy File" });
    const result = upsertCommandList([original], updated);
    expect(result).toHaveLength(1);
    expect(result[0].label).toBe("Copy File");
  });

  it("removes a command by id", () => {
    const a = makeCommand({ id: "a" });
    const b = makeCommand({ id: "b" });
    const result = removeCommandFromList([a, b], "a");
    expect(result).toEqual([b]);
  });

  it("removeCommandFromList is a no-op for an unknown id", () => {
    const a = makeCommand({ id: "a" });
    const result = removeCommandFromList([a], "unknown");
    expect(result).toEqual([a]);
  });

  it("finds a command by id", () => {
    const a = makeCommand({ id: "a" });
    const b = makeCommand({ id: "b" });
    expect(findCommandInList([a, b], "b")).toBe(b);
    expect(findCommandInList([a, b], "missing")).toBeUndefined();
  });

  it("filters commands by their `when` predicate", () => {
    const alwaysOn = makeCommand({ id: "always" });
    const disabled = makeCommand({ id: "disabled", when: () => false });
    const enabled = makeCommand({ id: "enabled", when: () => true });
    const result = listEnabledCommands([alwaysOn, disabled, enabled]);
    expect(result.map((c) => c.id)).toEqual(["always", "enabled"]);
  });
});
