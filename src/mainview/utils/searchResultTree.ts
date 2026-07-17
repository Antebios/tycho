import { getParentPath, getPathLeaf } from "./fileListViewHelpers";
import type {
  SearchContentMatch,
  SearchNameMatch,
} from "../../types/tauri.types";

/** A file leaf in the Advanced Search "view as tree" results. */
export interface SearchTreeFileNode {
  type: "file";
  name: string;
  path: string;
  size?: number;
  modified?: number;
  /** Present only in content-search mode: the line matches within this file. */
  contentMatches?: SearchContentMatch[];
}

/** A directory node in the Advanced Search "view as tree" results. */
export interface SearchTreeDirNode {
  type: "dir";
  name: string;
  path: string;
  /** True when this directory is itself a name-match result, not just an ancestor of one. */
  isMatch: boolean;
  children: SearchTreeNode[];
}

export type SearchTreeNode = SearchTreeDirNode | SearchTreeFileNode;

interface DirBucket {
  node: SearchTreeDirNode;
  childDirs: Map<string, DirBucket>;
  childFiles: Map<string, SearchTreeFileNode>;
}

function makeDirBucket(path: string, name: string, isMatch: boolean): DirBucket {
  return {
    node: { type: "dir", name, path, isMatch, children: [] },
    childDirs: new Map(),
    childFiles: new Map(),
  };
}

/**
 * Walks (and lazily creates) the chain of ancestor directory buckets between
 * `rootPath` and `targetDirPath`, returning the bucket for `targetDirPath`.
 * Intermediate directories that had no match of their own still appear as
 * plain (non-matching) nodes so the tree mirrors the real folder hierarchy.
 */
function ensureDirChain(
  root: DirBucket,
  rootPath: string,
  targetDirPath: string,
): DirBucket {
  if (!targetDirPath || targetDirPath === rootPath) return root;

  const chain: string[] = [];
  let cur = targetDirPath;
  // Safety cap avoids an infinite loop if getParentPath ever fails to
  // converge on an unexpected path shape.
  for (let i = 0; i < 1000 && cur && cur !== rootPath; i++) {
    chain.push(cur);
    const parent = getParentPath(cur);
    if (parent === cur) break;
    cur = parent;
  }
  chain.reverse();

  let bucket = root;
  for (const dirPath of chain) {
    let child = bucket.childDirs.get(dirPath);
    if (!child) {
      child = makeDirBucket(dirPath, getPathLeaf(dirPath), false);
      bucket.childDirs.set(dirPath, child);
    }
    bucket = child;
  }
  return bucket;
}

function finalize(bucket: DirBucket): SearchTreeNode[] {
  const dirNodes = Array.from(bucket.childDirs.values())
    .map((child) => {
      child.node.children = finalize(child);
      return child.node;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const fileNodes = Array.from(bucket.childFiles.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  return [...dirNodes, ...fileNodes];
}

/**
 * Converts a flat `search_workspace` result set into a nested tree mirroring
 * the real folder hierarchy under `rootPath`, so recursive ("Include
 * subdirectories") results can be viewed the same way the file tree looks
 * on disk instead of as an undifferentiated flat list. Content-mode matches
 * are grouped by file, mirroring the existing flat "group by file" view.
 */
export function buildSearchResultTree(
  rootPath: string,
  nameMatches: SearchNameMatch[],
  contentMatches: SearchContentMatch[],
): SearchTreeNode[] {
  const root = makeDirBucket(rootPath, getPathLeaf(rootPath) || rootPath, false);

  for (const match of nameMatches) {
    if (match.isDirectory) {
      const parentBucket = ensureDirChain(root, rootPath, getParentPath(match.path));
      const existing = parentBucket.childDirs.get(match.path);
      if (existing) {
        existing.node.isMatch = true;
      } else {
        parentBucket.childDirs.set(
          match.path,
          makeDirBucket(match.path, match.name, true),
        );
      }
    } else {
      const parentBucket = ensureDirChain(root, rootPath, getParentPath(match.path));
      parentBucket.childFiles.set(match.path, {
        type: "file",
        name: match.name,
        path: match.path,
        size: match.size,
        modified: match.modified,
      });
    }
  }

  const contentByPath = new Map<string, SearchContentMatch[]>();
  for (const match of contentMatches) {
    const existing = contentByPath.get(match.path);
    if (existing) {
      existing.push(match);
    } else {
      contentByPath.set(match.path, [match]);
    }
  }
  for (const [path, matches] of contentByPath) {
    const parentBucket = ensureDirChain(root, rootPath, getParentPath(path));
    parentBucket.childFiles.set(path, {
      type: "file",
      name: matches[0].name,
      path,
      contentMatches: matches,
    });
  }

  return finalize(root);
}
