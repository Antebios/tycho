import { describe, expect, it } from "vitest";
import {
  commandCenterLabel,
  middleTruncatePath,
  tildifyPath,
} from "../../src/mainview/utils/commandCenterHelpers";

describe("tildifyPath", () => {
  it("replaces a POSIX home folder with ~", () => {
    expect(tildifyPath("/home/rich/dev/tycho", "/home/rich")).toBe("~/dev/tycho");
    expect(tildifyPath("/home/rich", "/home/rich/")).toBe("~");
  });

  it("leaves other paths, Windows homes, and a root home unchanged", () => {
    expect(tildifyPath("/home/richard/dev", "/home/rich")).toBe("/home/richard/dev");
    expect(tildifyPath("C:\\Users\\rich\\dev", "C:\\Users\\rich")).toBe("C:\\Users\\rich\\dev");
    expect(tildifyPath("/srv/data", "/")).toBe("/srv/data");
    expect(tildifyPath("/home/rich/dev", null)).toBe("/home/rich/dev");
  });
});

describe("commandCenterLabel", () => {
  it("splits a folder into its name and parent", () => {
    expect(commandCenterLabel("/work/project")).toEqual({ name: "project", parent: "/work" });
    expect(commandCenterLabel("C:\\Users\\rich")).toEqual({ name: "rich", parent: "C:\\Users" });
    expect(commandCenterLabel("C:\\Users")).toEqual({ name: "Users", parent: "C:\\" });
  });

  it("shows a root by itself", () => {
    expect(commandCenterLabel("/")).toEqual({ name: "/", parent: null });
    expect(commandCenterLabel("C:\\")).toEqual({ name: "C:", parent: null });
  });
});

describe("middleTruncatePath", () => {
  it("keeps paths that fit", () => {
    expect(middleTruncatePath("/home/rich/dev", 40)).toBe("/home/rich/dev");
  });

  it("keeps the root and as many trailing segments as fit", () => {
    expect(
      middleTruncatePath("/home/richard/dev/tycho-tauri/src/mainview/components", 32),
    ).toBe("/home/…/src/mainview/components");
    expect(middleTruncatePath("C:\\Users\\richard\\dev\\tycho-tauri\\src", 22)).toBe(
      "C:\\…\\tycho-tauri\\src",
    );
    expect(middleTruncatePath("\\\\server\\share\\team\\projects\\tycho", 26)).toBe(
      "\\\\server\\share\\…\\tycho",
    );
  });

  it("always keeps the last segment and never lengthens the path", () => {
    expect(middleTruncatePath("/a/middle/an-exceptionally-long-folder-name", 10)).toBe(
      "/a/…/an-exceptionally-long-folder-name",
    );
    expect(middleTruncatePath("/aaaa/b/c", 8)).toBe("/aaaa/b/c");
  });
});
