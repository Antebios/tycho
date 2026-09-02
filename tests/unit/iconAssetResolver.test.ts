import { beforeEach, describe, expect, it } from "vitest";
import type { IconifyJSON } from "@iconify/types";
import {
  ICONIFY_URI_SCHEME,
  clearIconCollections,
  decodeFontCharacter,
  normalizePackRelativePath,
  parseIconifyUri,
  registerIconCollection,
  resolveIconAsset,
  resolveIconifyIcon,
  uniquifyIconBody,
} from "../../src/mainview/utils/iconAssetResolver";

const COLLECTION: IconifyJSON = {
  prefix: "test",
  width: 24,
  height: 24,
  icons: {
    plain: { body: '<path d="M0 0h24v24H0z"/>' },
    gradient: {
      body: '<linearGradient id="a"><stop/></linearGradient><path fill="url(#a)" d="M0 0h24v24H0z"/>',
    },
  },
  aliases: {
    "plain-alias": { parent: "plain" },
  },
};

beforeEach(() => {
  clearIconCollections();
  registerIconCollection("test", COLLECTION);
});

describe("parseIconifyUri", () => {
  it("splits collection and name", () => {
    expect(parseIconifyUri(`${ICONIFY_URI_SCHEME}codicon:file-code`)).toEqual({
      collection: "codicon",
      name: "file-code",
    });
  });

  it("rejects anything that is not an iconify URI", () => {
    expect(parseIconifyUri("./icons/file.svg")).toBeNull();
    expect(parseIconifyUri("https://example.com/a.svg")).toBeNull();
  });

  it("rejects malformed URIs", () => {
    expect(parseIconifyUri(`${ICONIFY_URI_SCHEME}codicon`)).toBeNull();
    expect(parseIconifyUri(`${ICONIFY_URI_SCHEME}:file`)).toBeNull();
    expect(parseIconifyUri(`${ICONIFY_URI_SCHEME}codicon:`)).toBeNull();
  });

  /*
   * The separator has to stay a colon: the theme manifests and
   * `scripts/generate-icon-subsets.mjs` both use `prefix:name`, and a parser
   * that disagreed with them resolved every icon in the app to nothing while
   * every build and typecheck stayed green.
   */
  it("rejects the slash-separated form", () => {
    expect(parseIconifyUri(`${ICONIFY_URI_SCHEME}codicon/file-code`)).toBeNull();
  });

  it("rejects names outside Iconify's grammar", () => {
    expect(parseIconifyUri(`${ICONIFY_URI_SCHEME}Codicon:File`)).toBeNull();
    expect(parseIconifyUri(`${ICONIFY_URI_SCHEME}codicon:../secret`)).toBeNull();
  });
});

describe("resolveIconifyIcon", () => {
  it("builds renderable SVG data", () => {
    const icon = resolveIconifyIcon("test", "plain");
    expect(icon).not.toBeNull();
    expect(icon!.kind).toBe("svg");
    expect(icon!.viewBox).toBe("0 0 24 24");
    expect(icon!.body).toContain("<path");
    expect(icon!.trusted).toBe(true);
  });

  it("resolves aliases to their parent artwork", () => {
    expect(resolveIconifyIcon("test", "plain-alias")?.body).toBe(
      resolveIconifyIcon("test", "plain")?.body,
    );
  });

  it("returns null for unknown collections and icons", () => {
    expect(resolveIconifyIcon("missing", "plain")).toBeNull();
    expect(resolveIconifyIcon("test", "missing")).toBeNull();
  });

  it("defaults to monochrome and honours a palette collection", () => {
    expect(resolveIconifyIcon("test", "plain")?.palette).toBe(false);

    clearIconCollections();
    registerIconCollection("test", { ...COLLECTION, info: undefined }, {
      palette: true,
    });
    expect(resolveIconifyIcon("test", "plain")?.palette).toBe(true);
  });
});

describe("uniquifyIconBody", () => {
  it("leaves bodies without internal ids untouched", () => {
    const body = '<path d="M0 0h24v24H0z"/>';
    expect(uniquifyIconBody(body)).toBe(body);
  });

  it("gives each instance a distinct id so repeated renders cannot collide", () => {
    const body = resolveIconifyIcon("test", "gradient")!.body;
    const first = uniquifyIconBody(body);
    const second = uniquifyIconBody(body);
    const third = uniquifyIconBody(body);

    // Iconify lets the first instance keep the original id and renames later
    // ones; what matters is that no two instances share an id.
    const ids = [first, second, third].map(
      (markup) => /id="([^"]+)"/.exec(markup)?.[1],
    );
    expect(new Set(ids).size).toBe(3);

    // Each instance's internal reference must point at its own id.
    for (const [index, markup] of [first, second, third].entries()) {
      expect(markup).toContain(`url(#${ids[index]})`);
    }
  });
});

describe("normalizePackRelativePath", () => {
  it("accepts plain relative asset paths", () => {
    expect(normalizePackRelativePath("icons/file.svg")).toBe("icons/file.svg");
    expect(normalizePackRelativePath("./icons/file.png")).toBe("icons/file.png");
    expect(normalizePackRelativePath("icons//nested/a.SVG")).toBe(
      "icons/nested/a.SVG",
    );
  });

  it.each([
    ["empty", ""],
    ["whitespace", "   "],
    ["parent traversal", "../../../etc/passwd.svg"],
    ["nested traversal", "icons/../../secret.svg"],
    ["posix absolute", "/etc/passwd.svg"],
    ["unc absolute", "\\\\server\\share\\a.svg"],
    ["windows drive", "C:/Windows/system32/a.svg"],
    ["backslash separator", "icons\\file.svg"],
    ["percent encoding", "icons/%2e%2e/secret.svg"],
    ["file scheme", "file:///etc/passwd.svg"],
    ["http scheme", "https://example.com/a.svg"],
    ["data scheme", "data:image/svg+xml;base64,AAAA"],
    ["javascript scheme", "javascript:alert(1)"],
    ["null byte", "icons/file.svg\0.txt"],
    ["directory only", "icons/"],
  ])("rejects %s", (_label, value) => {
    expect(normalizePackRelativePath(value)).toBeNull();
  });

  it.each(["a.js", "a.html", "a.woff2", "a.exe", "a"])(
    "rejects the disallowed extension in %s",
    (value) => {
      expect(normalizePackRelativePath(value)).toBeNull();
    },
  );
});

describe("decodeFontCharacter", () => {
  it("decodes the CSS escape form themes actually ship", () => {
    expect(decodeFontCharacter("\\E001")).toBe(String.fromCodePoint(0xe001));
    expect(decodeFontCharacter("\\f0a1")).toBe(String.fromCodePoint(0xf0a1));
  });

  it("passes through a literal character", () => {
    expect(decodeFontCharacter("\u{e001}")).toBe("\u{e001}");
  });

  it("passes through anything it does not recognise", () => {
    expect(decodeFontCharacter("\\ZZZZ")).toBe("\\ZZZZ");
  });
});

describe("resolveIconAsset", () => {
  it("returns none for a missing definition", () => {
    expect(resolveIconAsset(null).kind).toBe("none");
    expect(resolveIconAsset({}).kind).toBe("none");
  });

  it("resolves iconify URIs", () => {
    const icon = resolveIconAsset({
      iconPath: `${ICONIFY_URI_SCHEME}test:plain`,
    });
    expect(icon.kind).toBe("svg");
  });

  it("resolves pack-relative paths through the host callback", () => {
    const icon = resolveIconAsset(
      { iconPath: "icons/file.svg" },
      { resolveAssetUrl: (path) => `asset://pack/${path}` },
    );
    expect(icon).toEqual({ kind: "image", url: "asset://pack/icons/file.svg" });
  });

  it("refuses a traversal path even when the host would resolve it", () => {
    const icon = resolveIconAsset(
      { iconPath: "../../../etc/passwd.svg" },
      { resolveAssetUrl: (path) => `asset://pack/${path}` },
    );
    expect(icon.kind).toBe("none");
  });

  it("returns none when no host callback is available", () => {
    expect(resolveIconAsset({ iconPath: "icons/file.svg" }).kind).toBe("none");
  });

  it("prefers iconPath over a glyph, matching VS Code", () => {
    const icon = resolveIconAsset({
      iconPath: `${ICONIFY_URI_SCHEME}test:plain`,
      fontCharacter: "\\E001",
    });
    expect(icon.kind).toBe("svg");
  });

  it("resolves glyphs with the theme's font family", () => {
    const icon = resolveIconAsset(
      { fontCharacter: "\\E001", fontId: "seti", fontColor: "#f00" },
      { resolveFontFamily: (id) => `tycho-icons-${id}` },
    );
    expect(icon).toEqual({
      kind: "glyph",
      character: String.fromCodePoint(0xe001),
      fontFamily: "tycho-icons-seti",
      fontColor: "#f00",
      fontSize: undefined,
    });
  });
});
