export interface LuaSnippetInsertion {
  value: string;
  caret: number;
}

export function insertLuaSnippet(
  current: string,
  selectionStart: number,
  selectionEnd: number,
  snippet: string,
): LuaSnippetInsertion {
  const start = Math.max(0, Math.min(selectionStart, current.length));
  const end = Math.max(start, Math.min(selectionEnd, current.length));
  return {
    value: current.slice(0, start) + snippet + current.slice(end),
    caret: start + snippet.length,
  };
}