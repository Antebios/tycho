import { describe, expect, it } from "vitest";
import {
  assembleManual,
  findHelpTopic,
  parseHelpTopics,
  searchHelpTopics,
} from "../../src/mainview/help/helpContent";
import {
  USER_MANUAL_MARKDOWN,
  USER_MANUAL_TOPICS,
} from "../../src/mainview/help/manualContent";
import {
  CURATED_HELP_LINKS,
  getCuratedHelpLink,
  getCuratedHelpLinksForTopic,
} from "../../src/mainview/help/helpLinks";
import { renderHelpMarkdown } from "../../src/mainview/help/helpMarkdown";

describe("helpContent", () => {
  const markdown = `# Manual

Introductory content is not a topic.

## Main Toolbar

Use \`${"${selectedPaths}"}\` to open every selected file.

### Lua buttons

Lua callbacks receive path-free context.

\`\`\`markdown
## Not a topic
\`\`\`

## Main Toolbar

Duplicate headings retain stable unique IDs.

## Profiles

Profiles preserve workspace settings.
`;

  it("extracts level-two topics while retaining nested content", () => {
    const topics = parseHelpTopics(markdown);

    expect(topics.map(({ id, title }) => ({ id, title }))).toEqual([
      { id: "main-toolbar", title: "Main Toolbar" },
      { id: "main-toolbar-2", title: "Main Toolbar" },
      { id: "profiles", title: "Profiles" },
    ]);
    expect(topics[0].markdown).toContain("### Lua buttons");
    expect(topics.some((topic) => topic.title === "Not a topic")).toBe(false);
  });

  it("searches all terms and ranks title matches before body-only matches", () => {
    const topics = parseHelpTopics(markdown);
    const results = searchHelpTopics(topics, "toolbar selected");

    expect(results.map((result) => result.topic.id)).toEqual(["main-toolbar"]);
    expect(results[0].snippet).toContain("selected");
    expect(searchHelpTopics(topics, "toolbar")[0].topic.id).toBe("main-toolbar");
  });

  it("returns no search results for a blank query", () => {
    expect(searchHelpTopics(parseHelpTopics(markdown), "   ")).toEqual([]);
  });

  it("finds topics by their stable ID", () => {
    const topics = parseHelpTopics(markdown);

    expect(findHelpTopic(topics, "profiles")?.title).toBe("Profiles");
    expect(findHelpTopic(topics, "missing")).toBeUndefined();
  });

  it("indexes the publishable manual source imported by Vite", () => {
    expect(USER_MANUAL_MARKDOWN).not.toContain("> **TODO:**");
    expect(USER_MANUAL_TOPICS.map(({ id }) => id)).toEqual([
      "getting-started", "tour-of-the-interface", "navigating",
      "tabs-and-split-panes", "comparecraft", "selecting-files", "view-modes",
      "working-with-files", "drag-and-drop", "finding-things",
      "preview-and-metadata", "terminal", "commands-and-menus",
      "customizing-the-layout", "appearance-and-themes", "extensions",
      "profiles", "activity-history", "keyboard-reference", "platform-notes",
      "glossary",
    ]);
    expect(findHelpTopic(USER_MANUAL_TOPICS, "commands-and-menus")?.markdown)
      .toContain("### Main toolbar");
  });

  it("orders pages by filename and preserves headings inside fenced examples", () => {
    const manual = assembleManual({
      "02-second.md": "# Second\n## Detail",
      "01-first.md": "# First\r\n```md\r\n# Example\r\n## Example\r\n```",
    });
    const topics = parseHelpTopics(manual);
    expect(topics.map(topic => topic.id)).toEqual(["first", "second"]);
    expect(topics[0].markdown).toContain("```md\n# Example\n## Example\n```");
    expect(topics[1].markdown).toContain("### Detail");
  });

  it("rejects missing, ambiguous or misnamed Help topics", () => {
    expect(() => assembleManual({})).toThrow(/empty/i);
    expect(() => assembleManual({ "01-one.md": "No title" })).toThrow(/01-one/);
    expect(() => assembleManual({ "01-one.md": "# One\n# Two" })).toThrow(/01-one/);
    expect(() => assembleManual({ "01-one.md": "# Changed" })).toThrow(/01-one/);
    expect(() => assembleManual({ "01-one.md": "# One", "01-two.md": "# Two" })).toThrow(/01-two/);
    expect(() => assembleManual({ "01-one.md": "# One", "02-one.md": "# One" })).toThrow(/02-one/);
  });

  it("finds placement and close behavior in the dedicated CompareCraft topic", () => {
    const [result] = searchHelpTopics(USER_MANUAL_TOPICS, "CompareCraft Dock Back");
    expect(result.topic.id).toBe("comparecraft");
    expect(result.topic.markdown).toContain("Remember last location");
    expect(result.topic.markdown).toContain("Close comparison");
  });

  it("renders formatting while removing active content and Markdown links", () => {
    const html = renderHelpMarkdown(`## Safe

[untrusted](https://example.com) **formatting**

<img src=x onerror="alert(1)"><script>alert(1)</script>`);

    expect(html).toContain("<strong>formatting</strong>");
    expect(html).toContain("untrusted");
    expect(html).not.toContain("href");
    expect(html).not.toContain("script");
    expect(html).not.toContain("onerror");
  });

  it("resolves only app-curated external references", () => {
    expect(getCuratedHelpLink("lua54Reference")).toEqual(
      CURATED_HELP_LINKS.lua54Reference,
    );
    expect(getCuratedHelpLink("https://example.com")).toBeUndefined();
    expect(getCuratedHelpLinksForTopic("commands-and-menus")).toEqual([
      { id: "lua54Reference", ...CURATED_HELP_LINKS.lua54Reference },
    ]);
    expect(getCuratedHelpLinksForTopic("getting-started")).toEqual([]);
  });
});