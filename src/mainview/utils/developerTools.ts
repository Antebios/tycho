import { createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { executableApprovalDialogState } from "../state/executableApprovalDialogState";
import { toastStore } from "../state/toastStore";
import { workspaceStore } from "../state/workspaceStore";
import { approveToolbarExecutable } from "./toolbarExecutableActions";

// Suggested developer tools (Alpha UX R10). Rust detects and launches VS Code;
// the frontend only shows the result and asks for ADR-027 local approval.

export const VSCODE_ITEM_ID = "suggested.openInVSCode";

type OpenInEditorResult =
  | { outcome: "launched" }
  | { outcome: "approvalRequired"; executablePath: string }
  | { outcome: "unavailable" };

interface VsCodeStatus {
  executablePath: string | null;
  approved: boolean;
}

const [vscodePath, setVscodePath] = createSignal<string | null>(null);
const [vscodeApproved, setVscodeApproved] = createSignal(false);

export { vscodePath };

/** VS Code is installed but not yet approved for the active profile (Alpha UX render 02). */
export const vscodeNeedsApproval = () => vscodePath() !== null && !vscodeApproved();

/** Re-run when the active profile changes, because approvals are per profile. */
export async function detectDeveloperTools(): Promise<void> {
  try {
    const status = await invoke<VsCodeStatus>("vscode_status", {
      profileName: profileName(),
    });
    setVscodePath(status.executablePath ?? null);
    setVscodeApproved(status.approved);
  } catch {
    setVscodePath(null);
    setVscodeApproved(false);
  }
}

const profileName = () => workspaceStore.getActiveProfileName() ?? "Default";

export async function openInVSCode(folder: string): Promise<void> {
  try {
    const result = await invoke<OpenInEditorResult>("open_in_vscode", {
      profileName: profileName(),
      path: folder,
    });
    if (result.outcome === "launched") {
      setVscodeApproved(true);
      return;
    }
    if (result.outcome === "unavailable") {
      setVscodePath(null);
      toastStore.show({ message: "VS Code was not found on this computer.", variant: "warning" });
      return;
    }
    setVscodeApproved(false);
    executableApprovalDialogState.open({
      title: "Allow Open in VS Code?",
      executablePath: result.executablePath,
      onApprove: async () => {
        await approveToolbarExecutable(VSCODE_ITEM_ID, result.executablePath);
        await openInVSCode(folder);
      },
    });
  } catch (error) {
    toastStore.show({
      message: `Couldn't open VS Code: ${error instanceof Error ? error.message : String(error)}`,
      variant: "error",
    });
  }
}
