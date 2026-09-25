import DOMPurify from "dompurify";
import { Renderer, marked } from "marked";

const HELP_MARKDOWN_TAGS = [
  "blockquote",
  "br",
  "code",
  "del",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "li",
  "ol",
  "p",
  "pre",
  "strong",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "ul",
] as const;

export function renderHelpMarkdown(markdown: string): string {
  const renderer = new Renderer();
  renderer.html = () => "";
  renderer.link = ({ tokens }) => renderer.parser.parseInline(tokens);
  renderer.image = ({ tokens }) => renderer.parser.parseInline(tokens);

  const html = marked.parse(markdown, { async: false, renderer }) as string;
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...HELP_MARKDOWN_TAGS],
    ALLOWED_ATTR: ["class"],
  });
}