/**
 * Type definitions for Tauri backend responses
 */

import type {
  SemanticColorTokens,
  ThemeAppearance,
  ThemeDefinition,
} from "../mainview/utils/themeHelpers";

export type PlatformThemeSource = "omarchy";

export interface WindowPlatformInfo {
  platform: "linux" | "macos" | "windows" | "other";
  tiledCompositor: boolean;
}

/** Only native, session-bound reports can describe cwd and readiness. */
export type TerminalDirectoryStatus =
  | { id: string; state: "unsupported" | "exited" | "denied" }
  | {
      id: string;
      state: "verified";
      cwd: string;
      idle: boolean;
      revision: number;
      /** Expected revision of the originating request; null for shell changes. */
      replyTo: number | null;
    };

export interface TerminalSnapshot {
  output: Array<{ seq: number; data: string }>;
  exited: boolean;
  directory: TerminalDirectoryStatus;
}

export interface PlatformThemeSummary {
  source: PlatformThemeSource;
  available: boolean;
  activeThemeName: string | null;
}

export interface PlatformThemeResult {
  source: PlatformThemeSource;
  activeThemeName: string;
  appearance: ThemeAppearance;
  colors: SemanticColorTokens;
}

export interface PlatformThemeChangedEvent {
  result: PlatformThemeResult | null;
  error: string | null;
}

export interface InstalledThemePack {
  definition: ThemeDefinition;
}

export interface DiagnosticsInfo {
  directory: string;
  level: string;
  maxFileSizeBytes: number;
  maxFiles: number;
  automaticUpload: boolean;
}

export interface ToolbarActionContext {
  activePath: string;
  sourcePath: string;
  targetPath: string | null;
  selectedPaths: string[];
  workspaceName: string;
  modifierKeys: string[];
  /** Both panes by position while split (ADR-027 two-pane context). */
  split?: SplitPaneContext | null;
}

export interface SplitPaneContext {
  leftPath: string;
  rightPath: string;
  leftSelectedPaths: string[];
  rightSelectedPaths: string[];
  focused: "left" | "right";
}

/** Which toolbar an executable action belongs to; approvals are per surface. */
export type ToolbarSurface = "mainToolbar" | "workspaceToolbar" | "paneActionBar";

export interface ToolbarExecutionResult {
  /** `launched`: a detached tool started; Tycho does not wait for it. */
  outcome: "completed" | "cancelled" | "failed" | "timedOut" | "launched";
  exitCode: number | null;
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  message: string;
}

export type EntryComparison = "identical" | "different" | "leftOnly" | "rightOnly";

/** One entry of Compare Folders (Alpha UX R22), matched by name. */
export interface ComparedEntry {
  name: string;
  status: EntryComparison;
  isDirectory: boolean;
  /** For different files, the side with the later modified time. */
  newer: "left" | "right" | null;
}

export interface DirectoryComparison {
  leftPath: string;
  rightPath: string;
  entries: ComparedEntry[];
  truncated: boolean;
}

export interface FileComparison {
  identical: boolean;
  difference: "size" | "content" | null;
}

export type ComparisonCounterpart = { kind: "match"; path: string } | { kind: "missing" | "ambiguous" };

export type ComparisonMode = "auto" | "text" | "hex" | "table" | "picture";
export type HexAlign = "complete" | "fast" | "none";

export interface TableSettings {
  delimiter: "auto" | "comma" | "tab" | "semicolon" | "pipe";
  header: boolean;
  /** Zero-based column indices. An empty list aligns by row content. */
  keys: number[];
}

export interface VisualComparisonRequest {
  comparisonId: string;
  leftPath: string;
  rightPath: string;
  rules: "standard" | "strict";
  mode: ComparisonMode;
  align: HexAlign;
  table: TableSettings;
}

export type VisualComparisonError =
  | "invalidRequest" | "invalidKeys" | "invalidPatch" | "unsupportedPicture" | "unavailable" | "unsupported" | "changed"
  | "tooLarge" | "busy" | "cancelled" | "engine";

export interface HexComparison {
  leftBase64: string;
  rightBase64: string;
  byteIdentical: boolean;
  alignment: {
    leftSize: number;
    rightSize: number;
    align: HexAlign;
    /** [kind, length] runs: 0 same, 1 left only, 2 right only, 3 changed. */
    map: [number, number][];
    counts: [number, number, number, number];
  };
}

export interface TableComparison {
  byteIdentical: boolean;
  lossy: boolean;
  rightHeader: string[];
  rightDelimiter: string;
  data: {
    header: string[];
    delimiter: string;
    columns: number;
    left: string[][];
    right: string[][];
    rows: Array<{
      l?: number;
      r?: number;
      k: "same" | "changed" | "unimportant" | "left" | "right";
      cells?: number[];
      minor?: number[];
    }>;
  };
}

interface PictureInfo {
  width: number;
  height: number;
  format: string;
  hasAlpha: boolean;
}

export interface PictureComparison {
  byteIdentical: boolean;
  left: PictureInfo;
  right: PictureInfo;
  counts: { same: number; important: number; unimportant: number; leftOrphan: number; rightOrphan: number };
  scaled: boolean;
  previews: [string, string, string];
}

export type VisualComparison =
  | { kind: "text"; result: TextComparison }
  | { kind: "picture"; result: PictureComparison }
  | { kind: "patch"; result: ComparedTextSide }
  | { kind: "table"; result: TableComparison }
  | { kind: "hex"; result: HexComparison };

export interface ComparedTextSide {
  lines: string[];
  encoding: string;
  bom: boolean;
  eol: string;
  finalNewline: boolean;
  lossy: boolean;
}

export interface TextComparison {
  left: ComparedTextSide;
  right: ComparedTextSide;
  byteIdentical: boolean;
  diff: {
    rows: Array<{
      l?: number;
      r?: number;
      k: "same" | "unimportant" | "changed" | "left" | "right";
      h?: number;
      /** Half-open UTF-16 ranges in the original lines. */
      ls?: [number, number][];
      rs?: [number, number][];
    }>;
    hunks: Array<{ start: number; end: number; important: boolean }>;
    important: number;
    unimportant: number;
    sameLines: number;
    /** Line equality only; encoding and line endings may still differ. */
    identical: boolean;
  };
}

export interface PersonalLuaStatus {
  enabled: boolean;
  loaded: boolean;
  commandCount: number;
  requestedCapabilities: LuaCapability[];
  approvedCapabilities: LuaCapability[];
  approvalRequired: boolean;
}

export type LuaCapability =
  | "commandsRegister"
  | "processRun"
  | "selectionRead"
  | "toolbarRegister"
  | "uiNotify";

export interface PersonalLuaCommandDescriptor {
  id: string;
  label: string;
  category: string | null;
  icon: string | null;
  hasVisiblePredicate: boolean;
  hasEnabledPredicate: boolean;
}

export interface PersonalLuaPredicateContext {
  revision: number;
  selectionCount: number;
  focusedPane: "primary" | "secondary";
  splitVisible: boolean;
  workspaceName: string;
  modifierKeys: Array<"control" | "alt" | "shift" | "meta">;
}

export interface PersonalLuaPredicateState {
  id: string;
  visible: boolean;
  enabled: boolean;
}

export interface PersonalLuaNotificationEvent {
  message: string;
  level: "info" | "success" | "warning" | "error";
}

/** A theme contributed by an installed extension. Mirrors the Rust serde shape. */
export interface ContributedIconTheme {
  id: string;
  label: string;
  /** Path to the `*icon-theme.json`, relative to the extension directory. */
  path: string;
}

export interface ContributedColorTheme {
  label: string;
  uiTheme: string;
  path: string;
}

export interface ExtensionContributions {
  iconThemes: ContributedIconTheme[];
  productIconThemes: ContributedIconTheme[];
  themes: ContributedColorTheme[];
}

/**
 * An extension installed into the offline store (`list_extensions`).
 * Only declarative contributions are surfaced; `hasMain` flags that the
 * extension ships code, which Tycho never executes in MVP1/MVP2.
 */
export interface InstalledExtension {
  /** `<publisher>.<name>-<version>`; also the on-disk directory name. */
  id: string;
  publisher: string;
  name: string;
  version: string;
  displayName: string | null;
  description: string | null;
  /** Absolute path to the installed extension directory (for asset URLs). */
  location: string;
  hasMain: boolean;
  contributes: ExtensionContributions;
}

/** A theme extension returned by the opt-in Open VSX registry search. */
export interface OpenVsxExtension {
  namespace: string;
  name: string;
  version: string;
  category: string;
  displayName: string;
  description: string | null;
  license: string | null;
  downloadCount: number | null;
}

export interface OpenVsxSearchPage {
  extensions: OpenVsxExtension[];
  total: number;
}

/** Availability of the isolated Windows Shell action-provider sidecar. */
export type WindowsShellDiagnosticCode =
  | "unsupportedPlatform"
  | "stateUnavailable"
  | "circuitOpen"
  | "startup";

export interface WindowsShellProviderDiagnostic {
  code: WindowsShellDiagnosticCode;
  message: string;
}

export interface WindowsShellProviderStatus {
  available: boolean;
  message: string | null;
  diagnostic: WindowsShellProviderDiagnostic | null;
}

export interface WindowsShellMenuResult {
  outcome: "invoked" | "cancelled" | "tychoCommand" | "unavailable";
  message: string | null;
  tychoCommandId: string | null;
}

/** Read-only snapshot of simple top-level entries from the Windows Shell menu. */
export interface WindowsShellMenuItemDescriptor {
  title: string;
  enabled: boolean;
  checked: boolean;
  invocationToken?: string;
}

export interface WindowsShellMenuDescription {
  items: WindowsShellMenuItemDescriptor[];
  requiresNativeFallback: boolean;
}

export interface LinuxActionProviderStatus {
  available: boolean;
  message: string | null;
}

export interface LinuxActionDescriptor {
  providerId: string;
  title: string;
  enabled: boolean;
  invocationToken: string;
}

export interface LinuxActionDescription {
  actions: LinuxActionDescriptor[];
}

export interface LinuxActionInvocationResult {
  outcome: "invoked" | "failed" | "unavailable";
  message: string | null;
}

export interface KdeServiceMenuSource {
  id: string;
  name: string;
  source: "user" | "system";
}

export interface KdeServiceMenuInventory {
  available: boolean;
  sources: KdeServiceMenuSource[];
  message: string | null;
}

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  /** True when the platform's file-listing policy treats this entry as hidden. */
  hidden: boolean;
  size: number;
  modified: number; // Unix timestamp in seconds
  /** Unix timestamp (seconds); 0 when the platform/filesystem can't report it. */
  created: number;
  /** Unix timestamp (seconds); 0 when the platform/filesystem can't report it. */
  accessed: number;
  /** True when the OS reports the entry as read-only. */
  readonly: boolean;
  /** Native display attributes, such as Unix `-rw-r--r--`. */
  attributes?: string;
  /** Original absolute path when this is a virtual Trash entry. */
  originalPath?: string | null;
  /** Opaque OS identifier for restoring this exact Trash entry. */
  trashId?: string | null;
  /** True when the entry belongs to the virtual Trash listing. */
  isTrashed?: boolean;
}

export interface DirectoryListing {
  path: string;
  entries: FileEntry[];
}

export interface DirectoryChangedEvent {
  paths: string[];
}

export interface DirectoryWatchSyncResult {
  unavailablePaths: string[];
}

export type SidebarLocationKind =
  | "place"
  | "device"
  | "network"
  | "cloud"
  | "library"
  | "wsl";

export interface SidebarLocation {
  id: string;
  label: string;
  path: string;
  uri: string | null;
  icon: string;
  kind: SidebarLocationKind;
  removable: boolean;
  readOnly: boolean;
  /** Total capacity in bytes, when the platform reports it (drive roots). */
  totalBytes: number | null;
  /** Free capacity in bytes, when the platform reports it (drive roots). */
  freeBytes: number | null;
  /** Backing target (UNC path for a mapped drive, source folder for a library). */
  target: string | null;
}

/**
 * Who supplies a section's `items`. `platform` sections arrive fully populated
 * from Rust; `workspace` sections are declared by the platform (id, label,
 * position) but filled in by the frontend from workspace state.
 */
export type SectionSource = "platform" | "workspace";

export interface SidebarSection {
  id: string;
  label: string;
  source: SectionSource;
  /** Drop the section entirely instead of rendering an empty-state row. */
  hideWhenEmpty: boolean;
  items: SidebarLocation[];
}

/**
 * Platform-owned explorer sidebar catalog. Which sections exist, their labels,
 * and their order are decided per platform in Rust — the frontend renders
 * whatever it is handed and never assumes a given section is present.
 */
export interface SidebarLocationsSnapshot {
  platform: string;
  sections: SidebarSection[];
  warning: string | null;
}

/** Outcome returned after a platform-native external file drag begins or completes. */
export interface ExternalFileDragResult {
  outcome: "started" | "dropped" | "cancelled" | "unsupported";
  message: string | null;
}

export interface PackagedLuaPluginStatus {
  id: string;
  enabled: boolean;
  loaded: boolean;
  commandCount: number;
  requestedCapabilities: LuaCapability[];
  approvedCapabilities: LuaCapability[];
  approvalRequired: boolean;
}

export interface OpenWithApplication {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface OpenWithOptions {
  supported: boolean;
  applications: OpenWithApplication[];
}

/**
 * Result of the `compute_path_metadata` command backing the Metadata/
 * Properties panel (§6): recursive size + item counts for a folder (or a
 * single file's own size when the path isn't a directory). Cancellable via
 * `cancel_path_metadata` using the same `requestId`.
 */
export interface FolderSummary {
  totalSize: number;
  fileCount: number;
  dirCount: number;
  cancelled: boolean;
}

/**
 * Result of the `read_file_preview` command backing the side-panel Preview
 * tab: either decoded text content, an inline base64 image data URL, or an
 * "unsupported" reason (directory, binary file, oversized image) to render
 * as a placeholder message.
 */
export type FilePreview =
  | { kind: "text"; content: string; truncated: boolean }
  | { kind: "markdown"; content: string; truncated: boolean }
  | { kind: "image"; dataUrl: string }
  | { kind: "media"; dataUrl: string; mediaKind: "audio" | "video" }
  | { kind: "unsupported"; reason: string };

/** Result of the `get_thumbnail` command; images are at most 256px on the long edge. */
export type ThumbnailResult =
  | {
      kind: "image";
      dataUrl: string;
      width: number | null;
      height: number | null;
    }
  | { kind: "unsupported"; reason: string };

export interface DirTreeNode {
  id: string;
  name: string;
  path: string;
  level: number;
  children?: DirTreeNode[];
}

export type ConflictPolicy = "autoRename" | "overwrite" | "skip";

/** Opaque native versions. A missing target never authorizes replacement. */
export interface ExpectedTransfer {
  source: string;
  directory: string;
  target: string | null;
}

export interface FileTransferConflict {
  sourcePath: string;
  targetPath: string;
  sourceSize: number | null;
  targetSize: number | null;
  sourceModified: number | null;
  targetModified: number | null;
  sourceIsDir: boolean;
  targetIsDir: boolean;
  sameFile: boolean;
  overwriteBlocked: boolean;
  otherSourcePath: string | null;
}

export type FileTransferInspection =
  | { expected: ExpectedTransfer; conflict: FileTransferConflict | null }
  | { error: string };

export type FileOperationRequest =
  | {
      kind: "rename";
      path: string;
      newName: string;
    }
  | {
      kind: "delete";
      path: string;
    }
  | {
      kind: "permanentDelete";
      path: string;
    }
  | {
      kind: "newFile";
      directory: string;
      name: string;
    }
  | {
      kind: "newFolder";
      directory: string;
      name: string;
    }
  | {
      kind: "copy";
      sourcePath: string;
      targetDirectory: string;
      conflictPolicy?: ConflictPolicy;
      expected?: ExpectedTransfer;
    }
  | {
      kind: "cut";
      sourcePath: string;
      targetDirectory: string;
      conflictPolicy?: ConflictPolicy;
      expected?: ExpectedTransfer;
    };

export interface FileOperationResponse {
  success: boolean;
  /** True when a `skip` conflict policy caused a deliberate no-op. */
  skipped: boolean;
  operation: string;
  sourcePath: string | null;
  targetPath: string | null;
  error: string | null;
}

/** Archive commands are intentionally separate from undo-aware file operations. */
export type ArchiveConflictPolicy = "keepBoth" | "replace" | "skip";

export interface ArchiveConflict extends Omit<FileTransferConflict, "overwriteBlocked"> {
  /** ZIP-relative, always slash-separated. A folder precedes its descendants. */
  relativePath: string;
}

export interface ArchiveConflictDecision {
  relativePath: string;
  /** For two directories, replace means merge, never replace all descendants. */
  policy: ArchiveConflictPolicy;
}

interface ArchiveExtractionOptions {
  archivePath: string;
  conflictPolicy: "keepBoth";
  inspectionId: string;
  decisions: ArchiveConflictDecision[];
}

export type ArchiveOperationRequest =
  | ({ kind: "extractHere" } & ArchiveExtractionOptions)
  | { kind: "extractToFolder"; archivePath: string }
  | ({
      kind: "extractToDirectory";
      destinationDirectory: string;
    } & ArchiveExtractionOptions)
  | {
      kind: "compressToZip";
      sourcePaths: string[];
      destinationDirectory: string;
    };

export interface ArchiveOperationResponse {
  operation:
    | "extractHere"
    | "extractToFolder"
    | "extractToDirectory"
    | "compressToZip";
  targetPath: string;
  entryCount: number;
  /** Includes empty directory creation; false when every item was skipped. */
  changed: boolean;
  cancelled: boolean;
}

export interface ArchiveOperationProgress {
  requestId: string;
  operation: ArchiveOperationResponse["operation"];
  completedEntries: number;
  totalEntries: number | null;
  processedBytes: number;
}

export interface ArchiveConflictInspection {
  conflictNames: string[];
  inspectionId: string;
  conflicts: ArchiveConflict[];
}

/**
 * Request/response shapes for the `search_workspace` command backing the
 * Search side panel's advanced (recursive filename + file-content) search.
 * Distinct from the client-side quick filter, which only re-filters an
 * already-loaded single directory listing in the browser.
 */
export type SearchMode = "name" | "content" | "combined";

/** Which kinds of entries an advanced search should consider. */
export type SearchEntryType = "any" | "files" | "directories";

export interface SearchRequest {
  rootPath: string;
  query: string;
  mode: SearchMode;
  useRegex: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
  includeSubdirectories: boolean;
  maxResults?: number;
  /**
   * Filename pattern used only in `"combined"` mode to narrow which files
   * get content-searched (e.g. only `*.rs` files). Ignored otherwise.
   */
  namePattern?: string;
  entryType?: SearchEntryType;
  minSize?: number;
  maxSize?: number;
  /** Unix timestamps (seconds) — inclusive bounds on last-modified time. */
  modifiedAfter?: number;
  modifiedBefore?: number;
  /**
   * Unix timestamps (seconds) — inclusive bounds on file creation time.
   * Not every filesystem reports this; entries without it are excluded
   * whenever either bound is set.
   */
  createdAfter?: number;
  createdBefore?: number;
}

export interface SearchNameMatch {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: number;
}

export interface SearchContentMatch {
  path: string;
  name: string;
  lineNumber: number;
  lineText: string;
  matchStart: number;
  matchEnd: number;
}

export interface SearchResponse {
  nameMatches: SearchNameMatch[];
  contentMatches: SearchContentMatch[];
  truncated: boolean;
}
