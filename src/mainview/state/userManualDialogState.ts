import { createSignal } from "solid-js";

const [isOpen, setIsOpen] = createSignal(false);
const [topicId, setTopicId] = createSignal<string>();
let opener: HTMLElement | undefined;

export const userManualDialogState = {
  isOpen,
  topicId,
  open(requestedTopicId?: string, requestedOpener?: HTMLElement): void {
    opener = requestedOpener;
    if (requestedTopicId) setTopicId(requestedTopicId);
    setIsOpen(true);
  },
  close(): void {
    setIsOpen(false);
    const elementToFocus = opener;
    opener = undefined;
    queueMicrotask(() => elementToFocus?.focus({ preventScroll: true }));
  },
};