import type { Command } from "./commandRegistryHelpers";

/**
 * Scores how well `query` matches `label` for the command palette's
 * fuzzy filter. Returns `null` when there's no match at all.
 *
 * Cheap, dependency-free subsequence match (every character of `query`,
 * lowercased, must appear in order somewhere in `label`) with a bonus for
 * contiguous runs and an extra bonus for matching at the start of a word —
 * good enough for a few dozen commands without pulling in a fuzzy-match
 * library.
 */
export function fuzzyScoreMatch(query: string, label: string): number | null {
  const q = query.trim().toLowerCase();
  if (q.length === 0) {
    return 0;
  }

  const l = label.toLowerCase();
  let score = 0;
  let queryIndex = 0;
  let lastMatchIndex = -1;

  for (let i = 0; i < l.length && queryIndex < q.length; i++) {
    if (l[i] === q[queryIndex]) {
      const isWordStart = i === 0 || /\s/.test(l[i - 1]);
      const isContiguous = lastMatchIndex === i - 1;
      score += 1 + (isWordStart ? 2 : 0) + (isContiguous ? 1 : 0);
      lastMatchIndex = i;
      queryIndex += 1;
    }
  }

  return queryIndex === q.length ? score : null;
}

export interface RankedCommand {
  command: Command;
  score: number;
}

/**
 * Filters `commands` to those whose label or category matches `query` (via
 * `fuzzyScoreMatch`), sorted best-match-first. Matching against `category
 * label` gives a lower-weighted score than the label so label matches
 * always win ties.
 */
export function filterAndRankCommands(
  commands: Command[],
  query: string,
): Command[] {
  if (query.trim().length === 0) {
    return commands;
  }

  const ranked: RankedCommand[] = [];
  for (const command of commands) {
    const labelScore = fuzzyScoreMatch(query, command.label);
    const categoryScore = fuzzyScoreMatch(query, command.category);
    const best =
      labelScore !== null
        ? labelScore
        : categoryScore !== null
          ? categoryScore * 0.1
          : null;
    if (best !== null) {
      ranked.push({ command, score: best });
    }
  }

  return ranked
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.command);
}
