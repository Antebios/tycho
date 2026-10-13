import { toastStore } from "../state/toastStore";

export async function writeTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

/** Copies `text` and reports the outcome as a toast, so every Copy Path
 * route gives the same feedback whichever surface started it. */
export async function copyTextWithToast(
  text: string,
  successMessage: string,
): Promise<boolean> {
  try {
    await writeTextToClipboard(text);
    toastStore.show({ message: successMessage, variant: "success" });
    return true;
  } catch {
    toastStore.show({
      message: "Couldn't copy to the clipboard",
      variant: "error",
    });
    return false;
  }
}

export function copyPathSuccessMessage(text: string): string {
  const lines = text.split("\n").length;
  return lines > 1 ? `Copied ${lines} paths` : `Copied ${text}`;
}
