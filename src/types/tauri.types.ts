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
