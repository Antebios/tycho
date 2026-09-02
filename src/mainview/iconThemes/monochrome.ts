/**
 * Monochrome — the default built-in file icon theme.
 *
 * Backed entirely by codicon so the file list matches VS Code's own visual
 * language and stays legible against any colour theme. Because the glyphs are
 * single-colour, this theme deliberately groups many extensions onto a few
 * broad shapes rather than chasing per-language artwork; a monochrome icon
 * carries far less information than a coloured one, so extra variants would
 * add bundle weight without adding recognisability.
 */

import type { IconifyJSON } from "@iconify/types";
import type { FileIconThemeDocument } from "../utils/iconThemeHelpers";
import type { IconThemeLoadResult } from "../state/iconThemeStore";

const CODE_EXTENSIONS = [
  "js", "jsx", "mjs", "cjs", "ts", "tsx", "mts", "cts",
  "py", "pyw", "rs", "go", "java", "kt", "kts", "scala", "groovy",
  "c", "h", "cc", "cpp", "cxx", "hpp", "hxx", "cs", "fs", "vb",
  "rb", "php", "swift", "dart", "lua", "pl", "pm", "r", "jl",
  "html", "htm", "xhtml", "css", "scss", "sass", "less", "styl",
  "vue", "svelte", "astro", "elm", "ex", "exs", "erl", "hs", "clj",
  "asm", "s", "zig", "nim", "v",
];

const SHELL_EXTENSIONS = ["sh", "bash", "zsh", "fish", "ps1", "psm1", "bat", "cmd"];

const MEDIA_EXTENSIONS = [
  "png", "jpg", "jpeg", "gif", "bmp", "webp", "avif", "ico", "svg", "tiff",
  "psd", "ai", "sketch", "fig",
];

const AUDIO_VIDEO_EXTENSIONS = [
  "mp3", "wav", "flac", "ogg", "m4a", "aac", "wma",
  "mp4", "mov", "avi", "mkv", "webm", "wmv", "flv", "m4v",
];

const ARCHIVE_EXTENSIONS = [
  "zip", "tar", "gz", "tgz", "bz2", "xz", "7z", "rar", "zst", "lz", "cab",
];

const BINARY_EXTENSIONS = [
  "exe", "dll", "so", "dylib", "bin", "o", "obj", "a", "lib",
  "wasm", "class", "pyc", "pyo", "msi", "app", "deb", "rpm", "dmg", "iso",
];

const CONFIG_EXTENSIONS = [
  "yml", "yaml", "toml", "ini", "cfg", "conf", "properties", "env",
  "editorconfig", "gitconfig", "npmrc", "nvmrc", "babelrc", "eslintrc",
];

const DATA_EXTENSIONS = ["db", "sqlite", "sqlite3", "sql", "mdb", "accdb", "parquet"];

const TEXT_EXTENSIONS = ["txt", "log", "rtf", "nfo", "text"];

const KEY_EXTENSIONS = ["pem", "key", "crt", "cer", "pfx", "p12", "gpg", "asc", "pub"];

const DOCUMENT_EXTENSIONS = ["doc", "docx", "odt", "xls", "xlsx", "ods", "ppt", "pptx", "odp"];

const BOOK_EXTENSIONS = ["epub", "mobi", "azw", "azw3", "djvu"];

/** Expands a list of extensions onto a single icon definition id. */
function mapAll(extensions: string[], definitionId: string): Record<string, string> {
  return Object.fromEntries(extensions.map((extension) => [extension, definitionId]));
}

const document: FileIconThemeDocument = {
  iconDefinitions: {
    _file: { iconPath: "iconify://codicon:file" },
    _file_code: { iconPath: "iconify://codicon:file-code" },
    _file_media: { iconPath: "iconify://codicon:file-media" },
    _file_pdf: { iconPath: "iconify://codicon:file-pdf" },
    _file_zip: { iconPath: "iconify://codicon:file-zip" },
    _file_binary: { iconPath: "iconify://codicon:file-binary" },
    _file_submodule: { iconPath: "iconify://codicon:file-submodule" },
    _json: { iconPath: "iconify://codicon:json" },
    _markdown: { iconPath: "iconify://codicon:markdown" },
    _terminal: { iconPath: "iconify://codicon:terminal" },
    _database: { iconPath: "iconify://codicon:database" },
    _gear: { iconPath: "iconify://codicon:gear" },
    _lock: { iconPath: "iconify://codicon:lock" },
    _key: { iconPath: "iconify://codicon:key" },
    _book: { iconPath: "iconify://codicon:book" },
    _law: { iconPath: "iconify://codicon:law" },
    _note: { iconPath: "iconify://codicon:note" },
    _github: { iconPath: "iconify://codicon:github" },
    _package: { iconPath: "iconify://codicon:package" },
    _music: { iconPath: "iconify://codicon:play-circle" },
    _folder: { iconPath: "iconify://codicon:folder" },
    _folder_open: { iconPath: "iconify://codicon:folder-opened" },
    _root_folder: { iconPath: "iconify://codicon:root-folder" },
    _root_folder_open: { iconPath: "iconify://codicon:root-folder-opened" },
  },

  file: "_file",
  folder: "_folder",
  folderExpanded: "_folder_open",
  rootFolder: "_root_folder",
  rootFolderExpanded: "_root_folder_open",

  fileExtensions: {
    ...mapAll(CODE_EXTENSIONS, "_file_code"),
    ...mapAll(SHELL_EXTENSIONS, "_terminal"),
    ...mapAll(MEDIA_EXTENSIONS, "_file_media"),
    ...mapAll(AUDIO_VIDEO_EXTENSIONS, "_music"),
    ...mapAll(ARCHIVE_EXTENSIONS, "_file_zip"),
    ...mapAll(BINARY_EXTENSIONS, "_file_binary"),
    ...mapAll(CONFIG_EXTENSIONS, "_gear"),
    ...mapAll(DATA_EXTENSIONS, "_database"),
    ...mapAll(TEXT_EXTENSIONS, "_note"),
    ...mapAll(KEY_EXTENSIONS, "_key"),
    ...mapAll(DOCUMENT_EXTENSIONS, "_file"),
    ...mapAll(BOOK_EXTENSIONS, "_book"),
    json: "_json",
    jsonc: "_json",
    json5: "_json",
    md: "_markdown",
    mdx: "_markdown",
    markdown: "_markdown",
    pdf: "_file_pdf",
    xml: "_file_code",
    lock: "_lock",
  },

  fileNames: {
    "license": "_law",
    "license.md": "_law",
    "license.txt": "_law",
    "licence": "_law",
    "copying": "_law",
    "readme": "_book",
    "readme.md": "_book",
    "changelog.md": "_note",
    ".gitignore": "_github",
    ".gitattributes": "_github",
    ".gitmodules": "_file_submodule",
    "dockerfile": "_package",
    "docker-compose.yml": "_package",
    "docker-compose.yaml": "_package",
    "makefile": "_gear",
    "cmakelists.txt": "_gear",
    "package.json": "_package",
    "package-lock.json": "_lock",
    "bun.lock": "_lock",
    "bun.lockb": "_lock",
    "yarn.lock": "_lock",
    "pnpm-lock.yaml": "_lock",
    "cargo.toml": "_package",
    "cargo.lock": "_lock",
    "go.mod": "_package",
    "go.sum": "_lock",
  },

  languageIds: {
    json: "_json",
    jsonc: "_json",
    markdown: "_markdown",
    shellscript: "_terminal",
    powershell: "_terminal",
    sql: "_database",
    yaml: "_gear",
  },
};

export async function loadMonochromeFileIconTheme(): Promise<IconThemeLoadResult> {
  const collection = await import("./generated/codicon.json");
  return {
    document,
    collections: [
      {
        prefix: "codicon",
        data: collection.default as unknown as IconifyJSON,
        palette: false,
      },
    ],
  };
}
