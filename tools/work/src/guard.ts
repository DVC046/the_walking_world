// The same card twice (docs/project/collaboration.md#the-same-card-twice): commits name their card
// (`feat(M1.D1): …`), so a push can be checked against the board before it lands, and a sync can
// tell a person when a claim of theirs changed hands.
import { CARD_ID, holds, type Me } from './notes.ts';
import type { Board, Record_ } from './state.ts';

export interface Commit {
  hash: string;
  subject: string;
}

/** The card ids a commit subject names in its scope: `feat(M1.D1): …`, `fix(M1.A1,M1.A2): …`. */
export function cardScopes(subject: string): string[] {
  const scope = subject.match(/^[a-z]+\(([^)]+)\)!?:/)?.[1];
  return scope
    ? scope
        .split(',')
        .map((s) => s.trim())
        .filter((s) => CARD_ID.test(s))
    : [];
}

export interface Problem {
  commit: Commit;
  card: string;
  problem: string;
}

/**
 * Commits about to be pushed, checked against the board they would land on. A card must be held
 * by the pusher (claimed in this clone's slot, or shared with them) or already done (follow-up fixes
 * are anyone's). A card claimed by someone else, or by nobody, refuses the push.
 */
export function checkOutgoing(board: Board, commits: readonly Commit[], me: Me): Problem[] {
  const problems: Problem[] = [];
  for (const commit of commits) {
    for (const card of cardScopes(commit.subject)) {
      if (!board.cards.has(card) || board.done.has(card) || holds(board, card, me)) continue;
      const claim = board.claims.get(card);
      const problem = !claim
        ? `${card} is not claimed: \`pnpm work claim ${card}\` first`
        : claim.by === me.name
          ? `${card} is claimed by ${me.name} in slot ${claim.fields.slot}, not this clone (slot ${me.slot})`
          : `${card} is claimed by ${claim.by}`;
      problems.push({ commit, card, problem });
    }
  }
  return problems;
}

/** Claims this person held before a sync that someone else changed in it. */
export function lostClaims(
  before: ReadonlyMap<string, Record_>,
  board: Board,
  me: Me,
): { card: string; now: string }[] {
  const lost: { card: string; now: string }[] = [];
  for (const [card, claim] of before) {
    const mine = claim.by === me.name && (!claim.fields.slot || Number(claim.fields.slot) === me.slot);
    if (!mine || holds(board, card, me)) continue;
    const done = board.done.get(card);
    if (done?.by === me.name) continue;
    const now = board.claims.get(card);
    lost.push({
      card,
      now: done ? `recorded done by ${done.by}` : now ? `claimed by ${now.by}` : 'released by someone else',
    });
  }
  return lost;
}
