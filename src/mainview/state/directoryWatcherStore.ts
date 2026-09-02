import { invoke } from "@tauri-apps/api/core";
import type {
  DirectoryChangedEvent,
  DirectoryWatchSyncResult,
} from "../../types/tauri.types";
import { isTauriRuntime } from "../utils/tauri";
import {
  VIRTUAL_TRASH_PATH,
  parseLibraryVirtualPath,
} from "../utils/virtualLocations";

type InvokeCommand = <T>(
  command: string,
  args?: Record<string, unknown>,
) => Promise<T>;

export function getVisibleDirectoryWatchPaths(options: {
  primaryPath: string | null;
  secondaryPath: string | null;
  splitVisible: boolean;
}): string[] {
  const paths = [
    options.primaryPath,
    options.splitVisible ? options.secondaryPath : null,
  ];
  return paths.filter(
    (path, index): path is string =>
      typeof path === "string" &&
      path.length > 0 &&
      path !== VIRTUAL_TRASH_PATH &&
      parseLibraryVirtualPath(path) === null &&
      paths.indexOf(path) === index,
  );
}

export function createDirectoryWatcherCoordinator(
  invokeCommand: InvokeCommand = invoke,
) {
  let pending = Promise.resolve<DirectoryWatchSyncResult>({
    unavailablePaths: [],
  });

  return {
    sync(paths: string[]): Promise<DirectoryWatchSyncResult> {
      const uniquePaths = [...new Set(paths)];
      pending = pending
        .catch(() => ({ unavailablePaths: [] }))
        .then(() =>
          invokeCommand<DirectoryWatchSyncResult>("sync_directory_watches", {
            paths: uniquePaths,
          }),
        );
      return pending;
    },
  };
}

const directoryWatcherCoordinator = createDirectoryWatcherCoordinator();

export function syncVisibleDirectoryWatches(
  paths: string[],
): Promise<DirectoryWatchSyncResult> {
  if (!isTauriRuntime()) {
    return Promise.resolve({ unavailablePaths: [] });
  }
  return directoryWatcherCoordinator.sync(paths);
}

export async function listenToDirectoryChanges(
  onChange: (event: DirectoryChangedEvent) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) return () => undefined;
  const { listen } = await import("@tauri-apps/api/event");
  return listen<DirectoryChangedEvent>("directory-changed", (event) => {
    onChange(event.payload);
  });
}
