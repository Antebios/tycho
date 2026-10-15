import { createSignal } from "solid-js";

export interface TransferDialogRequest {
  kind: "copy" | "cut";
  sourcePaths: string[];
  destination: string;
}

const [request, setRequest] = createSignal<TransferDialogRequest | null>(null);

/** Copy To / Move To dialog state (Alpha UX R9); sources are captured when it opens. */
export const transferDialogState = {
  request,
  open: (next: TransferDialogRequest) => setRequest(next),
  close: () => setRequest(null),
};
