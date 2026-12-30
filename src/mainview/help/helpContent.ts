export interface HelpTopic {
  id: string;
  title: string;
  markdown: string;
  searchText: string;
}

export interface HelpSearchResult {
  topic: HelpTopic;
  snippet: string;
}

const TOPIC_HEADING = /^##\s+(.+?)\s*#*\s*$/;
const FENCE = /^\s*(`{3,}|~{3,})/;

function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[`*_>#|~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function topicSlug(title: string): string {
  const slug = plainText(title)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "topic";
}

function createTopic(
  heading: string,
  lines: string[],
  usedIds: Map<string, number>,
): HelpTopic {
  const title = plainText(heading);
  const baseId = topicSlug(title);
  const count = (usedIds.get(baseId) ?? 0) + 1;
  usedIds.set(baseId, count);
  const id = count === 1 ? baseId : `${baseId}-${count}`;
  const markdown = [`## ${heading}`, ...lines].join("\n").trim();

  return {
    id,
    title,
    markdown,
    searchText: plainText(markdown).toLocaleLowerCase(),
  };
}

function* markdownLines(markdown: string) {
  let marker = "";
  for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const fence = line.match(FENCE)?.[1] ?? null;
    if (fence) {
      if (!marker) marker = fence;
      else if (fence.startsWith(marker) && line.trim() === fence) marker = "";
    }
    yield { line, inCode: !!marker };
  }
}

export function assembleManual(pages: Readonly<Record<string, string>>): string {
  const sections: string[] = [];
  const ids = new Set<string>();
  const orders = new Set<string>();
  for (const path of Object.keys(pages).sort()) {
    const file = path.split("/").pop()!;
    const title = pages[path].match(/^# ([^\r\n]+)/)?.[1];
    const id = title && topicSlug(title);
    const order = file.slice(0, 2);
    if (!id || !/^\d{2}-/.test(file) || file !== `${order}-${id}.md` ||
        orders.has(order) || ids.has(id)) {
      throw new Error(`Invalid or duplicate Help topic: ${file}`);
    }
    ids.add(id);
    orders.add(order);

    // Web pages start at H1; the bundled manual indexes topics at H2.
    const lines: string[] = [];
    for (const { line, inCode } of markdownLines(pages[path])) {
      if (!inCode && lines.length && /^#\s/.test(line)) {
        throw new Error(`Multiple Help titles in ${file}`);
      }
      lines.push(!inCode && /^#{1,5}\s/.test(line) ? `#${line}` : line);
    }
    sections.push(lines.join("\n").trim());
  }
  if (!sections.length) throw new Error("Empty Help manual");
  return sections.join("\n\n");
}

export function parseHelpTopics(markdown: string): HelpTopic[] {
  const topics: HelpTopic[] = [];
  const usedIds = new Map<string, number>();
  let currentHeading: string | null = null;
  let currentLines: string[] = [];

  for (const { line, inCode } of markdownLines(markdown)) {
    const heading = inCode ? null : line.match(TOPIC_HEADING)?.[1];
    if (heading) {
      if (currentHeading !== null) {
        topics.push(createTopic(currentHeading, currentLines, usedIds));
      }
      currentHeading = heading;
      currentLines = [];
      continue;
    }

    if (currentHeading !== null) currentLines.push(line);
  }

  if (currentHeading !== null) {
    topics.push(createTopic(currentHeading, currentLines, usedIds));
  }

  return topics;
}

function searchSnippet(text: string, terms: string[]): string {
  const firstMatch = terms.reduce((earliest, term) => {
    const index = text.indexOf(term);
    return index >= 0 ? Math.min(earliest, index) : earliest;
  }, Number.POSITIVE_INFINITY);
  const start = Number.isFinite(firstMatch) ? Math.max(0, firstMatch - 48) : 0;
  const clipped = text.slice(start, start + 180).trim();
  return `${start > 0 ? "..." : ""}${clipped}${start + 180 < text.length ? "..." : ""}`;
}

export function searchHelpTopics(
  topics: readonly HelpTopic[],
  query: string,
): HelpSearchResult[] {
  const terms = query
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return [];

  return topics
    .filter((topic) => terms.every((term) => topic.searchText.includes(term)))
    .sort((left, right) => {
      const leftTitle = left.title.toLocaleLowerCase();
      const rightTitle = right.title.toLocaleLowerCase();
      const leftScore = terms.some((term) => leftTitle.includes(term)) ? 0 : 1;
      const rightScore = terms.some((term) => rightTitle.includes(term)) ? 0 : 1;
      return leftScore - rightScore || left.title.localeCompare(right.title);
    })
    .map((topic) => ({ topic, snippet: searchSnippet(topic.searchText, terms) }));
}

export function findHelpTopic(
  topics: readonly HelpTopic[],
  topicId: string | null | undefined,
): HelpTopic | undefined {
  return topics.find((topic) => topic.id === topicId);
}