import { assembleManual, parseHelpTopics } from "./helpContent";

const pages = import.meta.glob<string>(
  ["../../../docs/manual/*.md", "!../../../docs/manual/index.md"],
  { eager: true, query: "?raw", import: "default" },
);

export const USER_MANUAL_MARKDOWN = assembleManual(pages);
export const USER_MANUAL_TOPICS = parseHelpTopics(USER_MANUAL_MARKDOWN);