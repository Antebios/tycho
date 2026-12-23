import { createSignal } from "solid-js";
import type { TransferSource } from "../utils/transferDialogHelpers";

export interface TransferDialogRequest {
  kind: "copy" | "cut";
  sourcePaths: string[];
  /** Names, kinds, and known sizes, aligned with `sourcePaths`. */
  sources?: TransferSource[];
  /** Library references aren't a pane selection and may span multiple folders. */
  libraryName?: string;
  destination: string;
}

const [request, setRequest] = createSignal<TransferDialogRequest | null>(null);

/** Copy To / Move To dialog state (Alpha UX R9); sources are captured when it opens. */
export const transferDialogState = {
  request,
  open: (next: TransferDialogRequest) => setRequest(next),
  close: () => setRequest(null),
};
