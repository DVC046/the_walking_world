// The board's state: the cards (docs/milestones), the claims (work/claims/<id>.md) and the done
// records (work/done/<id>.md). One file per claim and per record, so parallel users never edit the
// same file; status is derived, never written into the milestone files.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Card, type Milestone, parseMilestone } from './cards.ts';

export interface Record_ {
  task: string;
  by: string;
  fields: Record<string, string>;
}

export interface Board {
  root: string;
  milestones: Milestone[];
  cards: Map<string, Card>;
  claims: Map<string, Record_>;
  done: Map<string, Record_>;
}

export type Status = 'done' | 'claimed' | 'held' | 'ready' | 'blocked';

export function readRecord(text: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([a-z_]+):\s*(.*)$/);
    if (m) fields[m[1] as string] = (m[2] as string).trim();
  }
  return fields;
}

export function writeRecord(fields: Record<string, string>): string {
  return `${Object.entries(fields)
    .filter(([, v]) => v !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n')}\n`;
}

function readRecords(dir: string): Map<string, Record_> {
  const out = new Map<string, Record_>();
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.md') || name === 'README.md') continue;
    const fields = readRecord(readFileSync(join(dir, name), 'utf8'));
    const task = fields.task ?? name.replace(/\.md$/, '');
    out.set(task, { task, by: fields.by ?? '?', fields });
  }
  return out;
}

export function loadBoard(root: string): Board {
  const dir = join(root, 'docs', 'milestones');
  const files = readdirSync(dir)
    .filter((f) => /^M\d+-.+\.md$/.test(f))
    .sort((a, b) => Number(a.match(/^M(\d+)/)?.[1]) - Number(b.match(/^M(\d+)/)?.[1]));
  const milestones = files.map((f) =>
    parseMilestone(`docs/milestones/${f}`, readFileSync(join(dir, f), 'utf8')),
  );
  const cards = new Map<string, Card>();
  for (const m of milestones) for (const c of m.cards) cards.set(c.id, c);
  return {
    root,
    milestones,
    cards,
    claims: readRecords(join(root, 'work', 'claims')),
    done: readRecords(join(root, 'work', 'done')),
  };
}

export function statusOf(board: Board, id: string): Status {
  if (board.done.has(id)) return 'done';
  if (board.claims.has(id)) return 'claimed';
  const card = board.cards.get(id);
  if (!card) return 'blocked';
  if (card.hold) return 'held';
  return card.needs.every((n) => board.done.has(n)) ? 'ready' : 'blocked';
}

/** The lowest milestone with unfinished cards not on hold (the one the team is in). */
export function currentMilestone(board: Board): Milestone | undefined {
  return board.milestones.find((m) =>
    m.cards.some((c) => !board.done.has(c.id) && statusOf(board, c.id) !== 'held'),
  );
}

/**
 * Ready cards in the order to take them: gates after every other card (a gate waits on the
 * director's play and does not hold the next milestone: collaboration.md#gates), then the lowest
 * milestone first, the preferred lane first within it, then file order. Cards in later milestones
 * are offered once their needs are done.
 */
export function readyCards(board: Board, preferLane?: string): Card[] {
  const ready = board.milestones.flatMap((m) => m.cards).filter((c) => statusOf(board, c.id) === 'ready');
  const gate = (c: Card) => (c.lane === 'G' ? 1 : 0);
  const rank = (c: Card) => (preferLane && c.lane === preferLane ? 0 : 1);
  return ready
    .map((c, i) => ({ c, i }))
    .sort(
      (a, b) => gate(a.c) - gate(b.c) || a.c.milestone - b.c.milestone || rank(a.c) - rank(b.c) || a.i - b.i,
    )
    .map(({ c }) => c);
}
