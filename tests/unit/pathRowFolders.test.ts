import { describe, expect, it } from "vitest";
import { buildBreadcrumbSegments } from "../../src/mainview/utils/fileListViewHelpers";
import {
  completionMatches,
  cycleCompletion,
  filterFolders,
  parseCompletionTarget,
  selectFolders,
  startCompletion,
} from "../../src/mainview/utils/pathRowFolders";

const entry = (name: string, isDirectory = true) => ({ name, path: `/p/${name}`, isDirectory });

describe("buildBreadcrumbSegments", () => {
  it("shows Windows drive paths natively", () => {
    expect(buildBreadcrumbSegments("C:\\Users\\me")).toEqual([
      { label: "C:", path: "C:\\" },
      { label: "Users", path: "C:\\Users\\" },
      { label: "me", path: "C:\\Users\\me\\" },
    ]);
  });

  it("keeps a UNC share as one root crumb", () => {
    expect(buildBreadcrumbSegments("\\\\server\\share\\docs")).toEqual([
      { label: "\\\\server\\share", path: "\\\\server\\share\\" },
      { label: "docs", path: "\\\\server\\share\\docs\\" },
    ]);
  });

  it("leaves POSIX paths unchanged", () => {
    expect(buildBreadcrumbSegments("/home/me").map((segment) => segment.path)).toEqual([
      "/",
      "/home",
      "/home/me",
    ]);
  });

  it("keeps a crumb for the POSIX filesystem root", () => {
    expect(buildBreadcrumbSegments("/")).toEqual([{ label: "root", path: "/" }]);
    expect(buildBreadcrumbSegments("")).toEqual([]);
  });
});

describe("folder lists", () => {
  it("keeps folders only, sorted naturally, capped", () => {
    const folders = selectFolders(
      [entry("b10"), entry("a.txt", false), entry("B2"), entry("a")],
      2,
    );
    expect(folders.map((folder) => folder.name)).toEqual(["a", "B2"]);
  });

  it("filters by substring, ignoring case", () => {
    const folders = selectFolders([entry("Docs"), entry("src"), entry("docker")]);
    expect(filterFolders(folders, "DOC").map((folder) => folder.name)).toEqual(["docker", "Docs"]);
  });
});

describe("Tab completion", () => {
  it("parses the folder to list and the partial name", () => {
    expect(parseCompletionTarget("/work/pr")).toEqual({
      parent: "/work/",
      listPath: "/work",
      prefix: "pr",
    });
    expect(parseCompletionTarget("C:\\Us")).toEqual({
      parent: "C:\\",
      listPath: "C:\\",
      prefix: "Us",
    });
    expect(parseCompletionTarget("/s")?.listPath).toBe("/");
    expect(parseCompletionTarget("work")).toBeNull();
  });

  it("matches prefixes and cycles in both directions", () => {
    const folders = selectFolders([entry("src"), entry("scripts"), entry("docs")]);
    const matches = completionMatches(folders, "S");
    expect(matches).toEqual(["scripts", "src"]);

    const first = startCompletion("/p/", matches, false);
    expect(first?.value).toBe("/p/scripts");
    const second = cycleCompletion(first, "/p/scripts", false);
    expect(second?.value).toBe("/p/src");
    expect(cycleCompletion(second, "/p/src", true)?.value).toBe("/p/scripts");
    expect(startCompletion("/p/", matches, true)?.value).toBe("/p/src");
  });

  it("restarts when the draft was edited", () => {
    const state = startCompletion("/p/", ["src"], false);
    expect(cycleCompletion(state, "/p/sr", false)).toBeNull();
    expect(startCompletion("/p/", [], false)).toBeNull();
  });
});
