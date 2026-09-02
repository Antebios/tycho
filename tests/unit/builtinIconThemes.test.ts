import { describe, expect, it } from "vitest";
import type { IconifyJSON } from "@iconify/types";
import {
  compileFileIconTheme,
  compileProductIconTheme,
  resolveFileIcon,
  resolveProductIcon,
  validateFileIconTheme,
  validateProductIconTheme,
  type FileIconAssociations,
  type FileIconThemeDocument,
  type IconDefinition,
} from "../../src/mainview/utils/iconThemeHelpers";
import {
  CODICON_PRODUCT_ICON_IDS,
  TYCHO_PRODUCT_ICON_IDS,
} from "../../src/mainview/utils/productIconIds";
import {
  clearIconCollections,
  ICONIFY_URI_SCHEME,
  registerIconCollection,
  resolveIconAsset,
} from "../../src/mainview/utils/iconAssetResolver";
import {
  BUILTIN_FILE_ICON_THEMES,
  BUILTIN_PRODUCT_ICON_THEMES,
  DEFAULT_FILE_ICON_THEME_ID,
  DEFAULT_PRODUCT_ICON_THEME_ID,
} from "../../src/mainview/iconThemes";
import { BUILTIN_ICON_ATTRIBUTIONS } from "../../src/mainview/iconThemes/attributions";

const FILE_THEMES = BUILTIN_FILE_ICON_THEMES;
const codiconProductIconTheme = BUILTIN_PRODUCT_ICON_THEMES[0];
const fluentColorProductIconTheme = BUILTIN_PRODUCT_ICON_THEMES.find(
  (theme) => theme.id === "fluent-color",
)!;

/** Every association map a file icon theme may carry, flattened for checking. */
const ASSOCIATION_KEYS = [
  "folderNames",
  "folderNamesExpanded",
  "rootFolderNames",
  "rootFolderNamesExpanded",
  "fileExtensions",
  "fileNames",
  "languageIds",
] as const satisfies readonly (keyof FileIconAssociations)[];

const SINGLE_KEYS = [
  "file",
  "folder",
  "folderExpanded",
  "rootFolder",
  "rootFolderExpanded",
] as const satisfies readonly (keyof FileIconAssociations)[];

function referencedDefinitionIds(document: FileIconThemeDocument): string[] {
  const ids: string[] = [];
  for (const key of SINGLE_KEYS) {
    const value = document[key];
    if (typeof value === "string") ids.push(value);
  }
  for (const key of ASSOCIATION_KEYS) {
    const map = document[key];
    if (map) ids.push(...Object.values(map));
  }
  return ids;
}

/**
 * Collects the `prefix:name` pairs a set of icon definitions points at, so a
 * test can confirm the shipped subset actually contains them.
 */
function iconifyReferences(
  definitions: Record<string, IconDefinition>,
): { prefix: string; name: string }[] {
  const references: { prefix: string; name: string }[] = [];
  for (const definition of Object.values(definitions)) {
    const path = definition.iconPath;
    if (!path?.startsWith(ICONIFY_URI_SCHEME)) continue;
    const [prefix, name] = path.slice(ICONIFY_URI_SCHEME.length).split(":");
    references.push({ prefix, name });
  }
  return references;
}

/**
 * Every name the subset is entitled to contain, given a set of references.
 *
 * Referencing an alias legitimately drags its parent in — that is how Iconify
 * stores shared artwork — so a pruned subset holds more than the referenced
 * names alone. Walking the alias chain distinguishes that from real bloat.
 */
function reachableNames(collection: IconifyJSON, names: string[]): Set<string> {
  const reachable = new Set<string>();
  for (const name of names) {
    let current: string | undefined = name;
    while (current && !reachable.has(current)) {
      reachable.add(current);
      current = collection.aliases?.[current]?.parent;
    }
  }
  return reachable;
}

describe("built-in file icon themes", () => {
  for (const theme of FILE_THEMES) {
    describe(theme.id, () => {
      it("produces a document the validator accepts", async () => {
        const { document } = await theme.load();
        const result = validateFileIconTheme(document);

        expect(result.errors).toEqual([]);
        expect(result.warnings).toEqual([]);
        expect(result.valid).toBe(true);
      });

      it("declares defaults for files, folders and root folders", async () => {
        const { document } = await theme.load();
        const parsed = validateFileIconTheme(document).document;

        expect(parsed).not.toBeNull();
        for (const key of SINGLE_KEYS) {
          expect(parsed?.[key], `${theme.id} is missing "${key}"`).toBeTruthy();
        }
      });

      it("never points an association at an undefined icon", async () => {
        const { document } = await theme.load();
        const parsed = validateFileIconTheme(document).document!;

        // A dangling association is silently dropped at resolve time, so it
        // would otherwise surface as a mysteriously missing icon rather than a
        // failure. Catching typos here is the whole point.
        const dangling = referencedDefinitionIds(parsed).filter(
          (id) => !(id in parsed.iconDefinitions),
        );
        expect([...new Set(dangling)]).toEqual([]);
      });

      /*
       * Drift guard. `scripts/generate-icon-subsets.mjs` prunes each collection
       * down to the icons the manifests reference; adding a reference without
       * regenerating would ship a theme with holes. Comparing the manifest
       * against the committed subset makes that a test failure instead.
       */
      it("resolves every icon against the generated subset", async () => {
        const { document, collections } = await theme.load();
        const parsed = validateFileIconTheme(document).document!;
        expect(collections?.length).toBeGreaterThan(0);

        const available = new Map(
          collections!.map((collection) => [
            collection.prefix,
            new Set([
              ...Object.keys(collection.data.icons ?? {}),
              ...Object.keys(collection.data.aliases ?? {}),
            ]),
          ]),
        );

        const missing = iconifyReferences(parsed.iconDefinitions).filter(
          ({ prefix, name }) => !available.get(prefix)?.has(name),
        );
        expect(missing).toEqual([]);
      });
    });
  }

  it("gives every theme a distinct id and label", () => {
    expect(new Set(FILE_THEMES.map((theme) => theme.id)).size).toBe(
      FILE_THEMES.length,
    );
    expect(new Set(FILE_THEMES.map((theme) => theme.label)).size).toBe(
      FILE_THEMES.length,
    );
  });

  it("marks colourful sets as palette and monochrome as not", async () => {
    const byId = new Map(FILE_THEMES.map((theme) => [theme.id, theme]));
    const monochrome = await byId.get("monochrome")!.load();
    const vscodeIcons = await byId.get("vscode-icons")!.load();
    const material = await byId.get("material-icon-theme")!.load();

    expect(monochrome.collections?.[0].palette).toBe(false);
    expect(vscodeIcons.collections?.[0].palette).toBe(true);
    expect(material.collections?.[0].palette).toBe(true);
  });

  it("points both defaults at a registered theme", () => {
    expect(FILE_THEMES.map((theme) => theme.id)).toContain(
      DEFAULT_FILE_ICON_THEME_ID,
    );
    expect(BUILTIN_PRODUCT_ICON_THEMES.map((theme) => theme.id)).toContain(
      DEFAULT_PRODUCT_ICON_THEME_ID,
    );
  });
});

describe("generated icon subsets", () => {
  /*
   * A subset is shared by every theme that uses its prefix — Monochrome and the
   * Codicons product theme both load `generated/codicon.json`, so the file holds
   * the union of their references and neither theme downloads codicon twice.
   *
   * Asserting the union contains nothing extra is what keeps the 4.9 MB of
   * installed collections out of the bundle: if someone imports a whole
   * collection instead of running the generator, this fails immediately.
   */
  it("contain exactly what the themes reference, and nothing more", async () => {
    const loaded = await Promise.all(
      [...FILE_THEMES, codiconProductIconTheme].map((theme) => theme.load()),
    );

    const referencesByPrefix = new Map<string, string[]>();
    const dataByPrefix = new Map<string, IconifyJSON>();

    for (const { document, collections } of loaded) {
      const definitions = (document as { iconDefinitions: Record<string, IconDefinition> })
        .iconDefinitions;
      for (const { prefix, name } of iconifyReferences(definitions)) {
        referencesByPrefix.set(prefix, [
          ...(referencesByPrefix.get(prefix) ?? []),
          name,
        ]);
      }
      for (const collection of collections ?? []) {
        dataByPrefix.set(collection.prefix, collection.data);
      }
    }

    expect([...dataByPrefix.keys()].sort()).toEqual([
      "codicon",
      "material-icon-theme",
      "vscode-icons",
    ]);

    for (const [prefix, data] of dataByPrefix) {
      const expected = reachableNames(data, referencesByPrefix.get(prefix) ?? []);
      const shipped = [
        ...Object.keys(data.icons ?? {}),
        ...Object.keys(data.aliases ?? {}),
      ];

      expect(
        shipped.filter((name) => !expected.has(name)),
        `${prefix} ships icons no theme references`,
      ).toEqual([]);
    }
  });
});

describe("codicons product icon theme", () => {
  it("produces a document the validator accepts", async () => {
    const { document } = await codiconProductIconTheme.load();
    const result = validateProductIconTheme(document);

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("covers every product icon id the app can request", async () => {
    const { document } = await codiconProductIconTheme.load();
    const parsed = validateProductIconTheme(document).document!;

    const expected = [...CODICON_PRODUCT_ICON_IDS, ...TYCHO_PRODUCT_ICON_IDS];
    const missing = expected.filter((id) => !(id in parsed.iconDefinitions));

    expect(missing).toEqual([]);
  });

  it("defines no icon outside the known id list", async () => {
    const { document } = await codiconProductIconTheme.load();
    const parsed = validateProductIconTheme(document).document!;

    const known = new Set<string>([
      ...CODICON_PRODUCT_ICON_IDS,
      ...TYCHO_PRODUCT_ICON_IDS,
    ]);
    const unexpected = Object.keys(parsed.iconDefinitions).filter(
      (id) => !known.has(id),
    );

    expect(unexpected).toEqual([]);
  });

  it("resolves every icon against the generated subset", async () => {
    const { document, collections } = await codiconProductIconTheme.load();
    const parsed = validateProductIconTheme(document).document!;

    const available = new Set([
      ...Object.keys(collections![0].data.icons ?? {}),
      ...Object.keys(collections![0].data.aliases ?? {}),
    ]);
    const missing = iconifyReferences(parsed.iconDefinitions).filter(
      ({ name }) => !available.has(name),
    );

    expect(missing).toEqual([]);
  });

  it("uses glyph-free definitions so no icon font is required", async () => {
    const { document } = await codiconProductIconTheme.load();
    const parsed = validateProductIconTheme(document).document!;

    expect(parsed.fonts).toEqual([]);
    for (const [id, definition] of Object.entries(parsed.iconDefinitions)) {
      expect(definition.iconPath, `${id} has no iconPath`).toBeTruthy();
      expect(definition.fontCharacter).toBeUndefined();
    }
  });
});

describe("fluent color product icon theme", () => {
  it("produces a document the validator accepts", async () => {
    const { document } = await fluentColorProductIconTheme.load();
    const result = validateProductIconTheme(document);

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("covers every product icon id the app can request", async () => {
    const { document } = await fluentColorProductIconTheme.load();
    const parsed = validateProductIconTheme(document).document!;

    const expected = [...CODICON_PRODUCT_ICON_IDS, ...TYCHO_PRODUCT_ICON_IDS];
    const missing = expected.filter((id) => !(id in parsed.iconDefinitions));

    expect(missing).toEqual([]);
  });

  it("defines no icon outside the known id list", async () => {
    const { document } = await fluentColorProductIconTheme.load();
    const parsed = validateProductIconTheme(document).document!;

    const known = new Set<string>([
      ...CODICON_PRODUCT_ICON_IDS,
      ...TYCHO_PRODUCT_ICON_IDS,
    ]);
    const unexpected = Object.keys(parsed.iconDefinitions).filter(
      (id) => !known.has(id),
    );

    expect(unexpected).toEqual([]);
  });

  it("resolves every icon against the generated subsets", async () => {
    const { document, collections } = await fluentColorProductIconTheme.load();
    const parsed = validateProductIconTheme(document).document!;

    // Hybrid theme: colour glyphs come from fluent-color, chrome fallbacks from
    // codicon, so an icon may legitimately live in either collection.
    const availableByPrefix = new Map<string, Set<string>>();
    for (const collection of collections ?? []) {
      availableByPrefix.set(
        collection.prefix,
        new Set([
          ...Object.keys(collection.data.icons ?? {}),
          ...Object.keys(collection.data.aliases ?? {}),
        ]),
      );
    }

    const missing = iconifyReferences(parsed.iconDefinitions).filter(
      ({ prefix, name }) => !availableByPrefix.get(prefix)?.has(name),
    );

    expect(missing).toEqual([]);
  });

  it("keeps fluent-color multicolour and codicon monochrome", async () => {
    const { collections } = await fluentColorProductIconTheme.load();
    const byPrefix = new Map(
      (collections ?? []).map((collection) => [collection.prefix, collection]),
    );

    expect(byPrefix.get("fluent-color")?.palette).toBe(true);
    expect(byPrefix.get("codicon")?.palette).toBe(false);
  });

  it("uses glyph-free definitions so no icon font is required", async () => {
    const { document } = await fluentColorProductIconTheme.load();
    const parsed = validateProductIconTheme(document).document!;

    expect(parsed.fonts).toEqual([]);
    for (const [id, definition] of Object.entries(parsed.iconDefinitions)) {
      expect(definition.iconPath, `${id} has no iconPath`).toBeTruthy();
      expect(definition.fontCharacter).toBeUndefined();
    }
  });
});

describe("icon attributions", () => {
  it("records a licence for every shipped collection", () => {
    const collections = new Set(
      BUILTIN_ICON_ATTRIBUTIONS.map((entry) => entry.collection),
    );
    expect(collections.size).toBe(BUILTIN_ICON_ATTRIBUTIONS.length);

    for (const entry of BUILTIN_ICON_ATTRIBUTIONS) {
      expect(entry.license).toBeTruthy();
      expect(entry.author).toBeTruthy();
      expect(entry.url).toMatch(/^https:\/\//);
      expect(entry.themeIds.length).toBeGreaterThan(0);
    }
  });

  it("attributes codicon under CC BY 4.0, which requires notice", () => {
    const codicon = BUILTIN_ICON_ATTRIBUTIONS.find(
      (entry) => entry.collection === "Codicons",
    );
    expect(codicon?.license).toBe("CC-BY-4.0");
    expect(codicon?.themeIds).toContain("monochrome");
    expect(codicon?.themeIds).toContain("codicons");
  });

  it("names every built-in theme", () => {
    const attributed = new Set(
      BUILTIN_ICON_ATTRIBUTIONS.flatMap((entry) => entry.themeIds),
    );
    for (const theme of [
      ...FILE_THEMES,
      codiconProductIconTheme,
      fluentColorProductIconTheme,
    ]) {
      expect(attributed, `${theme.id} is unattributed`).toContain(theme.id);
    }
  });
});

/*
 * The suites above check each stage of the pipeline in isolation, which let a
 * separator mismatch between the manifests (`iconify://codicon:close`) and the
 * URI parser (which expected a slash) ship: validation passed, compilation
 * passed, the subset contained every name, and the app still rendered nothing
 * anywhere. These tests run a real manifest all the way to renderable artwork,
 * which is the only assertion that would have caught it.
 */
describe("end-to-end icon resolution", () => {
  it("turns a codicon product id into renderable SVG", async () => {
    const { document, collections } = await codiconProductIconTheme.load();
    clearIconCollections();
    for (const collection of collections!) {
      registerIconCollection(collection.prefix, collection.data, {
        palette: collection.palette,
      });
    }

    const compiled = compileProductIconTheme(
      validateProductIconTheme(document).document!,
    );

    for (const id of ["close", "folder-opened", "tycho.cut"]) {
      const icon = resolveIconAsset(resolveProductIcon(compiled, id));
      expect(icon.kind, `${id} did not resolve`).toBe("svg");
    }

    clearIconCollections();
  });

  it("turns a file name into renderable SVG under every file theme", async () => {
    for (const theme of FILE_THEMES) {
      const { document, collections } = await theme.load();
      clearIconCollections();
      for (const collection of collections!) {
        registerIconCollection(collection.prefix, collection.data, {
          palette: collection.palette,
        });
      }

      const compiled = compileFileIconTheme(
        validateFileIconTheme(document).document!,
      );

      for (const request of [
        { name: "main.ts" },
        { name: "src", isDirectory: true },
        { name: "no-such-extension.qqqq" },
      ]) {
        const icon = resolveIconAsset(resolveFileIcon(compiled, request));
        expect(
          icon.kind,
          `${theme.id} did not resolve ${request.name}`,
        ).toBe("svg");
      }

      clearIconCollections();
    }
  });
});
