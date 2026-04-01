import { getExtension } from "../core/pathUtils";
import type { IconDefinition, IconResolver, TreeNode } from "../core/types";

export type CreateFileIconResolverOptions = {
  custom?: Record<string, IconDefinition>;
  folderIcons?: Partial<{
    closed: IconDefinition;
    open: IconDefinition;
    empty: IconDefinition;
    loading: IconDefinition;
  }>;
  unknownFile?: IconDefinition;
};

const icon = (value: string): IconDefinition => ({
  type: "emoji",
  value,
});

const DEFAULT_FOLDER_ICONS = {
  closed: icon("📁"),
  open: icon("📂"),
  empty: icon("📁"),
  loading: icon("⏳"),
};

const DEFAULT_UNKNOWN_FILE_ICON = icon("📄");

const DEFAULT_EXTENSION_ICONS: Record<string, IconDefinition> = {
  ts: icon("🔷"),
  tsx: icon("🔷"),
  js: icon("📜"),
  jsx: icon("📜"),
  mjs: icon("📜"),
  cjs: icon("📜"),
  json: icon("{}"),
  jsonc: icon("{}"),
  md: icon("📝"),
  mdx: icon("📝"),
  png: icon("🖼"),
  jpg: icon("🖼"),
  jpeg: icon("🖼"),
  gif: icon("🖼"),
  svg: icon("🖼"),
  webp: icon("🖼"),
  mp4: icon("🎬"),
  webm: icon("🎬"),
  mov: icon("🎬"),
  mp3: icon("🎵"),
  wav: icon("🎵"),
  ogg: icon("🎵"),
  flac: icon("🎵"),
  zip: icon("📦"),
  tar: icon("📦"),
  gz: icon("📦"),
  "7z": icon("📦"),
  pdf: icon("📕"),
  env: icon("⚙️"),
  yaml: icon("⚙️"),
  yml: icon("⚙️"),
  toml: icon("⚙️"),
  ini: icon("⚙️"),
  sh: icon("🐚"),
  bash: icon("🐚"),
  zsh: icon("🐚"),
  fish: icon("🐚"),
  rs: icon("🦀"),
  py: icon("🐍"),
  go: icon("🐹"),
};

function normalizeExtension(extension: string): string {
  return extension.trim().toLowerCase().replace(/^\./, "");
}

function isDirectoryNode<T>(node: TreeNode<T>): boolean {
  const data = node.data as Record<string, unknown>;

  if (typeof data.isDirectory === "boolean") {
    return data.isDirectory;
  }

  if (node.isLeaf === true) return false;
  if (Array.isArray(node.children)) return true;
  if (node.childrenLoaded === false) return true;
  return false;
}

function getNodePathOrName<T>(node: TreeNode<T>): string {
  const data = node.data as Record<string, unknown>;

  for (const key of ["path", "name", "label", "title"]) {
    const value = data[key];
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }

  return node.id;
}

function getFileExtension<T>(node: TreeNode<T>): string {
  const value = getNodePathOrName(node);
  return normalizeExtension(getExtension(value));
}

export function createFileIconResolver<T = unknown>(
  options: CreateFileIconResolverOptions = {},
): IconResolver<T> {
  const folderIcons = {
    ...DEFAULT_FOLDER_ICONS,
    ...(options.folderIcons ?? {}),
  };

  const unknownFile = options.unknownFile ?? DEFAULT_UNKNOWN_FILE_ICON;

  const customByExtension = new Map<string, IconDefinition>();
  for (const [key, value] of Object.entries(options.custom ?? {})) {
    const normalized = normalizeExtension(key);
    if (normalized.length > 0) {
      customByExtension.set(normalized, value);
    }
  }

  return (node, state) => {
    if (isDirectoryNode(node)) {
      if (node.childrenLoaded === false) return folderIcons.loading;

      const hasChildren = Array.isArray(node.children) && node.children.length > 0;
      if (!hasChildren) return folderIcons.empty;

      return state.expanded ? folderIcons.open : folderIcons.closed;
    }

    const extension = getFileExtension(node);

    if (extension.length > 0 && customByExtension.has(extension)) {
      return customByExtension.get(extension)!;
    }

    if (extension.length > 0 && DEFAULT_EXTENSION_ICONS[extension]) {
      return DEFAULT_EXTENSION_ICONS[extension];
    }

    return unknownFile;
  };
}