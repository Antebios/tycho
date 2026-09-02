/**
 * File name → VS Code language ID resolution.
 *
 * VS Code icon themes may associate icons with a `languageIds` block instead of
 * a file extension, and the Seti-derived themes lean on it heavily. VS Code
 * gets these IDs from installed language extensions; Tycho has no extension
 * host in MVP2, so without a static table every `languageIds` association would
 * silently miss and those themes would degrade to a generic file icon.
 *
 * IDs here are the identifiers VS Code's own built-in language extensions
 * declare, so a theme authored against VS Code resolves against Tycho too.
 */

/**
 * Extension (no leading dot, lowercase) → language ID.
 *
 * Compound extensions are legal keys. `getLanguageId` matches the longest
 * suffix first so `component.d.ts` resolves as TypeScript via `d.ts` rather
 * than stopping at `ts`, and so `tar.gz` never resolves as gzip-only.
 */
export const LANGUAGE_ID_BY_EXTENSION: Readonly<Record<string, string>> = {
  // Web
  html: "html",
  htm: "html",
  xhtml: "html",
  vue: "vue",
  svelte: "svelte",
  astro: "astro",
  css: "css",
  scss: "scss",
  sass: "sass",
  less: "less",
  styl: "stylus",
  pug: "jade",
  jade: "jade",
  haml: "haml",
  slim: "slim",
  hbs: "handlebars",
  handlebars: "handlebars",
  ejs: "html",
  njk: "html",
  twig: "html",
  liquid: "html",

  // JavaScript / TypeScript
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "javascriptreact",
  ts: "typescript",
  mts: "typescript",
  cts: "typescript",
  "d.ts": "typescript",
  tsx: "typescriptreact",

  // Data / config
  json: "json",
  jsonc: "jsonc",
  json5: "json",
  yaml: "yaml",
  yml: "yaml",
  toml: "toml",
  xml: "xml",
  xsl: "xsl",
  xslt: "xsl",
  csv: "csv",
  tsv: "csv",
  ini: "ini",
  cfg: "ini",
  conf: "ini",
  properties: "properties",
  env: "dotenv",
  editorconfig: "properties",
  graphql: "graphql",
  gql: "graphql",
  proto: "proto",
  prisma: "prisma",

  // Systems
  c: "c",
  h: "c",
  cc: "cpp",
  cpp: "cpp",
  cxx: "cpp",
  "c++": "cpp",
  hpp: "cpp",
  hh: "cpp",
  hxx: "cpp",
  ino: "cpp",
  cu: "cuda-cpp",
  cuh: "cuda-cpp",
  m: "objective-c",
  mm: "objective-cpp",
  rs: "rust",
  go: "go",
  zig: "zig",
  nim: "nim",
  d: "d",
  v: "v",
  odin: "odin",

  // JVM / .NET
  java: "java",
  class: "java",
  jar: "java",
  kt: "kotlin",
  kts: "kotlin",
  groovy: "groovy",
  gradle: "groovy",
  scala: "scala",
  sc: "scala",
  clj: "clojure",
  cljs: "clojure",
  cljc: "clojure",
  edn: "clojure",
  cs: "csharp",
  csx: "csharp",
  fs: "fsharp",
  fsi: "fsharp",
  fsx: "fsharp",
  vb: "vb",
  razor: "razor",
  cshtml: "razor",
  vbhtml: "razor",

  // Scripting
  py: "python",
  pyi: "python",
  pyw: "python",
  ipynb: "jupyter",
  rb: "ruby",
  erb: "erb",
  gemspec: "ruby",
  php: "php",
  phtml: "php",
  pl: "perl",
  pm: "perl",
  t: "perl",
  lua: "lua",
  tcl: "tcl",
  r: "r",
  rmd: "markdown",
  jl: "julia",
  dart: "dart",
  swift: "swift",
  ex: "elixir",
  exs: "elixir",
  erl: "erlang",
  hrl: "erlang",
  hs: "haskell",
  lhs: "haskell",
  elm: "elm",
  ml: "ocaml",
  mli: "ocaml",
  fsproj: "xml",
  csproj: "xml",
  vbproj: "xml",
  sln: "plaintext",

  // Shell
  sh: "shellscript",
  bash: "shellscript",
  zsh: "shellscript",
  fish: "shellscript",
  ksh: "shellscript",
  ps1: "powershell",
  psm1: "powershell",
  psd1: "powershell",
  bat: "bat",
  cmd: "bat",
  nu: "nushell",

  // Infrastructure
  tf: "terraform",
  tfvars: "terraform",
  hcl: "hcl",
  dockerfile: "dockerfile",
  bicep: "bicep",
  nix: "nix",
  puppet: "puppet",
  pp: "puppet",

  // Databases
  sql: "sql",
  psql: "sql",
  mysql: "sql",
  plsql: "sql",
  db: "sql",
  sqlite: "sql",

  // Docs
  md: "markdown",
  markdown: "markdown",
  mdx: "mdx",
  rst: "restructuredtext",
  adoc: "asciidoc",
  asciidoc: "asciidoc",
  tex: "latex",
  ltx: "latex",
  bib: "bibtex",
  txt: "plaintext",
  log: "log",
  rtf: "plaintext",

  // Diff / VCS
  diff: "diff",
  patch: "diff",

  // Shaders / game
  glsl: "glsl",
  vert: "glsl",
  frag: "glsl",
  hlsl: "hlsl",
  shader: "shaderlab",
  wgsl: "wgsl",

  // Misc
  sol: "solidity",
  wasm: "wat",
  wat: "wat",
  s: "asm",
  asm: "asm",
  vhd: "vhdl",
  vhdl: "vhdl",
  sv: "systemverilog",
  makefile: "makefile",
  mk: "makefile",
  cmake: "cmake",
  applescript: "applescript",
  ahk: "ahk",
  vim: "viml",
};

/**
 * Whole file names that carry a language regardless of extension. VS Code
 * resolves these through language extensions' `filenames` contribution.
 */
export const LANGUAGE_ID_BY_FILE_NAME: Readonly<Record<string, string>> = {
  dockerfile: "dockerfile",
  containerfile: "dockerfile",
  "docker-compose.yml": "dockercompose",
  "docker-compose.yaml": "dockercompose",
  "compose.yml": "dockercompose",
  "compose.yaml": "dockercompose",
  makefile: "makefile",
  "gnumakefile": "makefile",
  "cmakelists.txt": "cmake",
  rakefile: "ruby",
  gemfile: "ruby",
  brewfile: "ruby",
  podfile: "ruby",
  vagrantfile: "ruby",
  gulpfile: "javascript",
  gruntfile: "javascript",
  ".bashrc": "shellscript",
  ".bash_profile": "shellscript",
  ".zshrc": "shellscript",
  ".profile": "shellscript",
  ".gitignore": "ignore",
  ".gitattributes": "properties",
  ".gitmodules": "properties",
  ".npmignore": "ignore",
  ".dockerignore": "ignore",
  ".eslintignore": "ignore",
  ".editorconfig": "properties",
  ".env": "dotenv",
  license: "plaintext",
  "license.md": "markdown",
  copying: "plaintext",
  notice: "plaintext",
  "cargo.lock": "toml",
  "go.sum": "plaintext",
  procfile: "plaintext",
};

/**
 * Every extension suffix of `fileName`, longest first.
 *
 * VS Code matches multi-dot names against each suffix, so `lib.d.ts` is
 * offered as `d.ts` and then `ts` — a theme that styles `.d.ts` specially wins
 * over its generic `.ts` rule.
 *
 * Index 0 is skipped because it is the base name. For a dotfile the base name
 * is empty, so `.gitignore` still offers `gitignore` as an extension; this
 * matches VS Code, where a theme's `fileExtensions` rule for `gitignore` does
 * apply to `.gitignore`.
 */
export function fileExtensionCandidates(fileName: string): string[] {
  const segments = fileName.toLowerCase().split(".");
  if (segments.length < 2) return [];

  const candidates: string[] = [];
  // Skip index 0: it is the base name, not an extension.
  for (let index = 1; index < segments.length; index += 1) {
    const candidate = segments.slice(index).join(".");
    if (candidate) candidates.push(candidate);
  }
  return candidates;
}

/**
 * Resolve a language ID for a file name, or `null` when nothing is known.
 *
 * Whole-name matches outrank extensions because `Dockerfile.prod` and
 * `Dockerfile` must both read as Docker, and a bare `Makefile` has no
 * extension to fall back on.
 */
export function getLanguageId(fileName: string): string | null {
  const normalized = fileName.toLowerCase().trim();
  if (!normalized) return null;

  const byName = LANGUAGE_ID_BY_FILE_NAME[normalized];
  if (byName) return byName;

  for (const candidate of fileExtensionCandidates(normalized)) {
    const byExtension = LANGUAGE_ID_BY_EXTENSION[candidate];
    if (byExtension) return byExtension;
  }

  /*
   * `Dockerfile.dev` and `Makefile.local` keep their identity in every editor,
   * so fall back to the leading segment once extension matching is exhausted.
   */
  const [baseName] = normalized.split(".");
  return LANGUAGE_ID_BY_FILE_NAME[baseName] ?? null;
}
