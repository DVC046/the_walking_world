// The tracking docs (docs/project/workflow.md, "5. Document"): `pnpm work done` writes a card's changelog
// line from its summary (one fact, one home), and every `pnpm sync` prints the `> ⚠ Stale …` marks a
// session left for the next one, so nothing goes stale unnoticed.

export const CHANGELOG = 'docs/project/changelog.md';
/** The longest summary `pnpm work done` takes: it is the changelog line; the details live in their docs. */
export const SUMMARY_MAX = 500;
/** The docs whose `> ⚠ Stale …` lines every sync prints until someone fills them and removes the mark. */
export const MARKABLE_DOCS = [
  'docs/project/status.md',
  'docs/project/playable.md',
  'docs/project/playtest.md',
  'docs/project/debt.md',
] as const;
export const STALE_MARK = '> ⚠ Stale';

/** A card's changelog line, on one line: `- YYYY-MM-DD <card> (<name>): <summary>`. */
export function changelogLine(date: string, card: string, by: string, summary: string): string {
  return `- ${date} ${card} (${by}): ${summary.replace(/\s+/g, ' ').trim()}`;
}

/** The text with a line appended after its last line, the file ending in one newline. */
export function appendLine(text: string, line: string): string {
  return `${text.replace(/\s*$/, '')}\n${line}\n`;
}

/** A doc's stale marks, without the quote: `⚠ Stale since …: what is missing, who fills it`. */
export function staleMarks(text: string): string[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.startsWith(STALE_MARK))
    .map((line) => line.slice(2).trim());
}
