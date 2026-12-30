import { createSignal } from "solid-js";

export interface ExecutableApprovalRequest {
  title: string;
  executablePath: string;
  onApprove: () => Promise<void>;
}

const [request, setRequest] = createSignal<ExecutableApprovalRequest | null>(null);

/** One-time local approval prompt for a suggested executable (ADR-027). */
export const executableApprovalDialogState = {
  request,
  open: (next: ExecutableApprovalRequest) => setRequest(next),
  close: () => setRequest(null),
};
