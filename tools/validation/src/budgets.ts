// Context budgets (docs/project/context-budgets.md): what every agent session pays for, and the
// size of each kind of doc read on demand. Bytes; ≈ 4 bytes per token. Raising a budget is a
// decision: say why in the commit, and update context-budgets.md.

/** Loaded into every session through CLAUDE.md's @imports. Total ≤ 21 KB (≈ 5k tokens). */
export const ALWAYS_LOADED: Record<string, number> = {
  'CLAUDE.md': 9_500,
  'docs/project/status.md': 3_000,
  'docs/roadmap.md': 4_000,
  'docs/game/00-overview.md': 5_000,
};
export const ALWAYS_LOADED_TOTAL = 21_000;

export interface DocBudget {
  /** A folder (every .md inside, recursive) or one file. */
  path: string;
  max: number;
  why: string;
}

/** Read on demand, but whole: each file stays readable in one go. */
export const DOC_BUDGETS: DocBudget[] = [
  { path: 'docs/game', max: 16_000, why: 'a GDD chapter is read before changing its area' },
  { path: 'docs/game/compendium', max: 40_000, why: 'read by anchor (grep first), never whole' },
  { path: 'docs/systems', max: 12_000, why: 'one system per doc: how it works and where' },
  { path: 'docs/adr', max: 6_000, why: 'one decision per file' },
  { path: 'docs/milestones', max: 32_000, why: '`pnpm work show` prints one card; the file is read rarely' },
  { path: 'docs/lanes', max: 4_000, why: 'a lane brief is in almost every read set' },
  { path: 'docs/architecture/technical-design.md', max: 26_000, why: 'read by section' },
  { path: 'docs/project', max: 14_000, why: 'process docs, read by section' },
  { path: 'docs/project/archive', max: 40_000, why: 'a rotated log, read by grep, never whole' },
  { path: '.claude/skills', max: 7_000, why: 'a skill loads whole when invoked' },
];

/** Files exempt from DOC_BUDGETS, with the reason (logs read by grep, the source material). */
export const DOC_EXEMPT: Record<string, string> = {
  'docs/project/changelog.md': 'append-only; read by grep; rotated at each milestone gate',
  // Both sat at their budget, so every card that added a line paid a session's worth of trimming first.
  'docs/project/playtest.md': 'append-only; read by grep; rotated to archive/ at each milestone gate',
  'docs/project/debt.md': 'one line per open issue, deleted when fixed; read by grep; reviewed at each gate',
  'docs/project/bootstrap-plan.md': 'how the project was set up; read once',
};
