import { isTauriRuntime } from "../utils/tauri";

export const CURATED_HELP_LINKS = {
  lua54Reference: {
    label: "Lua 5.4 Reference Manual",
    url: "https://www.lua.org/manual/5.4/manual.html",
  },
} as const;

export type CuratedHelpLinkId = keyof typeof CURATED_HELP_LINKS;

const HELP_TOPIC_LINKS: Partial<
  Record<string, readonly CuratedHelpLinkId[]>
> = {
  "commands-and-menus": ["lua54Reference"],
};

export function getCuratedHelpLink(linkId: string) {
  return Object.prototype.hasOwnProperty.call(CURATED_HELP_LINKS, linkId)
    ? CURATED_HELP_LINKS[linkId as CuratedHelpLinkId]
    : undefined;
}

export async function openCuratedHelpLink(linkId: string): Promise<boolean> {
  const link = getCuratedHelpLink(linkId);
  if (!link) throw new Error("Unknown Help link");
  if (!isTauriRuntime()) return false;

  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(link.url);
  return true;
}

export function getCuratedHelpLinksForTopic(topicId: string) {
  return (HELP_TOPIC_LINKS[topicId] ?? []).map((id) => ({
    id,
    ...CURATED_HELP_LINKS[id],
  }));
}