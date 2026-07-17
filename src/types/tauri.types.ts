/**
 * Type definitions for Tauri backend responses
 */

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: number; // Unix timestamp in seconds
}

export interface DirectoryListing {
  path: string;
  entries: FileEntry[];
}

/**
 * Result of the `read_file_preview` command backing the side-panel Preview
 * tab: either decoded text content, an inline base64 image data URL, or an
 * "unsupported" reason (directory, binary file, oversized image) to render
 * as a placeholder message.
 */
export type FilePreview =
  | { kind: "text"; content: string; truncated: boolean }
  | { kind: "image"; dataUrl: string }
  | { kind: "unsupported"; reason: string };

export interface DirTreeNode {
  id: string;
  name: string;
  path: string;
  level: number;
  children?: DirTreeNode[];
}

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
    }
  | {
      kind: "cut";
      sourcePath: string;
      targetDirectory: string;
    };

export interface FileOperationResponse {
  success: boolean;
  operation: string;
  sourcePath: string | null;
  targetPath: string | null;
  error: string | null;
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
