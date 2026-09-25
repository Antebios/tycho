import manualMarkdown from "../../../docs/USER-MANUAL.md?raw";
import { parseHelpTopics } from "./helpContent";

export const USER_MANUAL_MARKDOWN = manualMarkdown;
export const USER_MANUAL_TOPICS = parseHelpTopics(USER_MANUAL_MARKDOWN);