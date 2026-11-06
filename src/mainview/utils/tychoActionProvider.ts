import type { ActionDescriptor } from "./actionProviderTypes";

export function createGeneratedExtractFolderName(
  archiveName: string,
  existingNames: readonly string[],
): string {
  const base = archiveName.replace(/\.zip$/i, "").trim() || "Extracted files";
  const occupied = new Set(existingNames.map((name) => name.toLocaleLowerCase()));
  let candidate = base;
  let suffix = 1;
  while (occupied.has(candidate.toLocaleLowerCase())) {
    candidate = `${base} (${suffix})`;
    suffix += 1;
  }
  return candidate;
}

export interface TychoRowActionOptions {
  selectionCount: number;
  isDirectory: boolean;
  isTrashed: boolean;
  canPaste: boolean;
  canExtractZip?: boolean;
  canCompress?: boolean;
  generatedExtractFolderName?: string;
  quickAccessLabel?: string;
  isInQuickAccess?: boolean;
}

function command(
  id: string,
  title: string,
  options: Partial<ActionDescriptor> = {},
): ActionDescriptor {
  return {
    id,
    providerId: "tycho",
    title,
    kind: "command",
    enabled: true,
    pinEligible: false,
    rankEligible: false,
    ...options,
  };
}

/**
 * The app-owned provider's stable row actions. Invocation remains in the
 * pane command boundary; this provider only describes availability and order.
 */
export function createTychoRowActions({
  selectionCount,
  isDirectory,
  isTrashed,
  canPaste,
  canExtractZip,
  canCompress,
  generatedExtractFolderName,
  quickAccessLabel,
  isInQuickAccess,
}: TychoRowActionOptions): ActionDescriptor[] {
  if (isTrashed) {
    return [command("tycho.restore", "Restore")];
  }

  const selectedCount = Math.max(1, selectionCount);
  const isSingleSelection = selectedCount === 1;
  const actions: ActionDescriptor[] = [];

  if (!isDirectory && isSingleSelection) {
    actions.push(command("tycho.open-with", "Open With..."));
  }
  if (isDirectory && isSingleSelection) {
    actions.push(command("tycho.open-in-new-tab", "Open in New Tab"));
    if (quickAccessLabel) {
      actions.push(
        command(
          isInQuickAccess
            ? "tycho.remove-from-quick-access"
            : "tycho.add-to-quick-access",
          `${isInQuickAccess ? "Remove from" : "Add to"} ${quickAccessLabel}`,
        ),
      );
    }
  }
  if (canExtractZip) {
    actions.push(
      command("tycho.extract-here", "Extract Here"),
      command("tycho.extract-to-picker", "Extract to..."),
      command(
        "tycho.extract-to-generated",
        `Extract to ${generatedExtractFolderName ?? "Extracted files"}/`,
      ),
    );
  }
  if (canCompress) {
    actions.push(command("tycho.compress-to-zip", "Compress to ZIP"));
  }

  actions.push(
    command(
      "tycho.copy",
      selectedCount > 1 ? `Copy ${selectedCount} Items` : "Copy",
    ),
    command(
      "tycho.cut",
      selectedCount > 1 ? `Cut ${selectedCount} Items` : "Cut",
    ),
  );

  if (isDirectory) {
    actions.push(command("tycho.paste-into-folder", "Paste Into Folder", { enabled: canPaste }));
    actions.push(
      command("tycho.calculate-size", selectedCount > 1 ? "Calculate Folder Sizes" : "Calculate Size"),
    );
  }

  actions.push(command("tycho.rename", "Rename", { enabled: isSingleSelection }));
  if (!isSingleSelection) {
    actions.push(command("tycho.batch-rename", `Rename ${selectedCount} Items...`));
  }

  actions.push(
    command(
      "tycho.delete",
      selectedCount > 1 ? `Delete ${selectedCount} Items` : "Delete",
      { destructive: true },
    ),
    command("tycho.permanent-delete", "Delete Permanently", {
      destructive: true,
    }),
    command("tycho.copy-path", "Copy Path"),
    command("tycho.copy-relative-path", "Copy Relative Path"),
    command("tycho.copy-as-name", "Copy as Name"),
    {
      id: "tycho.row-actions-end",
      providerId: "tycho",
      title: "",
      kind: "separator",
      enabled: false,
      pinEligible: false,
      rankEligible: false,
    },
  );

  return actions;
}