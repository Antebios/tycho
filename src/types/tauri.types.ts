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
