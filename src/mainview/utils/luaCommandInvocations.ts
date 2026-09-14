import { invoke } from "@tauri-apps/api/core";
import { toastStore } from "../state/toastStore";

export async function runLuaCommand(
  command: string,
  args: Record<string, unknown>,
  label: string,
): Promise<void> {
  const invocationId = crypto.randomUUID();
  let cancellationRequested = false;
  const toastId = toastStore.show({
    message: `Running ${label}...`,
    durationMs: null,
    action: {
      label: "Cancel",
      onAction: () => {
        cancellationRequested = true;
        void invoke("cancel_lua_process_invocation", { invocationId });
      },
    },
  });
  try {
    await invoke(command, { ...args, invocationId });
    toastStore.dismiss(toastId);
    toastStore.show({
      message: cancellationRequested
        ? `${label} cancelled.`
        : `${label} completed.`,
      variant: cancellationRequested ? "warning" : "success",
    });
  } catch {
    toastStore.dismiss(toastId);
    throw new Error(`${label} could not run.`);
  }
}
