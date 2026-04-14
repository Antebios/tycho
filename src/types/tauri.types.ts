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
