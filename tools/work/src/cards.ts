// Task cards live in docs/milestones/M<n>-<name>.md (format: docs/milestones/README.md). This file
// parses and checks them. It runs under Node's type stripping: Node built-ins only, `.ts` imports.

export const LANES = ['A', 'B', 'C', 'D', 'G'] as const;
export type Lane = (typeof LANES)[number];
export const SIZES = ['S', 'M', 'L'] as const;
export type Size = (typeof SIZES)[number];

/** Session budgets per size, in thousands of tokens (docs/project/context-budgets.md). */
export const SIZE_BUDGET_KTOK: Record<Size, number> = { S: 60, M: 150, L: 250 };
/** A card is short: the details belong in the GDD and the systems docs it links. */
export const CARD_MAX_BYTES = 1600;

export interface Card {
  id: string;
  milestone: number;
  title: string;
  lane: Lane;
  size: Size;
  needs: string[];
  /** Why the card waits for a later point ('' when it does not): not offered, not claimable. */
  hold: string;
  touches: string[];
  read: string[];
  do: string;
  doneWhen: string;
  /** The file and 1-based line of the heading. */
  file: string;
  line: number;
  bytes: number;
}

export interface Milestone {
  number: number;
  name: string;
  /** `mvp` milestones lead to the MVP; `full` ones come after the MVP boundary. */
  part: 'mvp' | 'full';
  file: string;
  cards: Card[];
}

const ID = /^M(\d+)\.([A-DG])(\d+)([a-z]?)$/;
const HEADING = /^### (M\d+\.[A-DG]\d+[a-z]?) · (.+)$/;
const FIELD = /^- (lane|touches|read|do|done when): ?(.*)$/;

export function parseMilestone(file: string, text: string): Milestone {
  const lines = text.split(/\r?\n/);
  const title = lines.find((l) => l.startsWith('# '));
  const m = title?.match(/^# M(\d+) · (.+?)(?: \((mvp|full)\))?$/);
  if (!m) throw new Error(`${file}: the first heading must be "# M<n> · <name> (mvp|full)"`);
  const milestone: Milestone = {
    number: Number(m[1]),
    name: (m[2] as string).trim(),
    part: (m[3] as 'mvp' | 'full' | undefined) ?? 'full',
    file,
    cards: [],
  };

  let current: {
    card: Partial<Card>;
    fields: Record<string, string>;
    start: number;
    bytes: number;
    last?: string;
  } | null = null;
  const flush = () => {
    if (!current) return;
    milestone.cards.push(finishCard(file, current.card, current.fields, current.start, current.bytes));
    current = null;
  };

  lines.forEach((line, index) => {
    const heading = line.match(HEADING);
    if (heading) {
      flush();
      current = {
        card: { id: heading[1] as string, title: (heading[2] as string).trim() },
        fields: {},
        start: index + 1,
        bytes: 0,
      };
    } else if (line.startsWith('## ') || line.startsWith('# ')) {
      flush();
      return;
    }
    if (!current) return;
    current.bytes += Buffer.byteLength(line, 'utf8') + 1;
    const field = line.match(FIELD);
    if (field) {
      current.last = field[1] as string;
      current.fields[current.last] = (field[2] as string).trim();
    } else if (current.last && /^ {2}\S/.test(line)) {
      current.fields[current.last] += ` ${line.trim()}`;
    } else if (line.trim() === '') {
      current.last = undefined;
    }
  });
  flush();
  return milestone;
}

function list(value: string | undefined, separator: RegExp): string[] {
  if (!value || value === '—' || value === '-') return [];
  return value
    .split(separator)
    .map((s) => s.trim().replace(/^`|`$/g, ''))
    .filter((s) => s && s !== '—');
}

function finishCard(
  file: string,
  card: Partial<Card>,
  fields: Record<string, string>,
  line: number,
  bytes: number,
): Card {
  const meta: Record<string, string> = {};
  // "A · size: M · needs: M0.A1, M0.D1 · hold: why"  (the first value is the lane)
  const laneLine = fields.lane ?? '';
  laneLine.split(' · ').forEach((part, i) => {
    if (i === 0) meta.lane = part.trim();
    else {
      const [k, ...v] = part.split(':');
      meta[(k as string).trim()] = v.join(':').trim();
    }
  });
  const id = card.id as string;
  return {
    id,
    milestone: Number(id.match(ID)?.[1] ?? -1),
    title: card.title ?? '',
    lane: meta.lane as Lane,
    size: meta.size as Size,
    needs: list(meta.needs, /,\s*/),
    hold: meta.hold ?? '',
    touches: list(fields.touches, /,\s*/),
    read: list(fields.read, /\s+·\s+|,\s*/),
    do: fields.do ?? '',
    doneWhen: fields['done when'] ?? '',
    file,
    line,
    bytes,
  };
}

export interface CardProblem {
  id: string;
  file: string;
  line: number;
  problem: string;
}

/** Checks every card and the dependency graph. Returns the problems (empty when all is well). */
export function checkCards(milestones: Milestone[]): CardProblem[] {
  const problems: CardProblem[] = [];
  const byId = new Map<string, Card>();
  const all = milestones.flatMap((m) => m.cards);
  for (const card of all) {
    const say = (problem: string) =>
      problems.push({ id: card.id, file: card.file, line: card.line, problem });
    const idMatch = card.id.match(ID);
    if (!idMatch) say('bad id');
    if (byId.has(card.id)) say('duplicate id');
    byId.set(card.id, card);
    if (!LANES.includes(card.lane)) say(`lane "${card.lane}" is not one of ${LANES.join(', ')}`);
    if (idMatch && idMatch[2] !== card.lane)
      say(`the id's lane letter ${idMatch[2]} differs from lane ${card.lane}`);
    if (!SIZES.includes(card.size)) say(`size "${card.size}" is not one of ${SIZES.join(', ')}`);
    if (card.touches.length === 0) say('no "touches" (the paths it owns, so parallel claims can be checked)');
    if (card.read.length === 0) say('no "read" (the read set that bounds its orientation)');
    if (!card.do) say('no "do"');
    if (!card.doneWhen) say('no "done when"');
    if (card.bytes > CARD_MAX_BYTES)
      say(`card is ${card.bytes} bytes (max ${CARD_MAX_BYTES}): move detail to the docs`);
  }
  for (const card of all) {
    for (const need of card.needs) {
      const dep = byId.get(need);
      if (!dep)
        problems.push({ id: card.id, file: card.file, line: card.line, problem: `needs unknown ${need}` });
      else if (dep.milestone > card.milestone) {
        problems.push({
          id: card.id,
          file: card.file,
          line: card.line,
          problem: `needs ${need} from a later milestone`,
        });
      } else if (dep.hold && !card.hold) {
        // It would wait forever unnoticed: hold it too, or drop the need.
        problems.push({
          id: card.id,
          file: card.file,
          line: card.line,
          problem: `needs ${need}, which is on hold`,
        });
      }
    }
  }
  // Cycles: depth-first over needs.
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string, path: string[]): void => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') {
      const card = byId.get(id) as Card;
      problems.push({ id, file: card.file, line: card.line, problem: `cycle: ${[...path, id].join(' → ')}` });
      return;
    }
    state.set(id, 'visiting');
    for (const need of byId.get(id)?.needs ?? []) if (byId.has(need)) visit(need, [...path, id]);
    state.set(id, 'done');
  };
  for (const card of all) visit(card.id, []);
  return problems;
}

/** Whether two path globs can name the same file (a conservative prefix test). */
export function globsOverlap(a: string, b: string): boolean {
  const base = (g: string) => g.replace(/\*.*$/, '').replace(/\/$/, '');
  const pa = base(a);
  const pb = base(b);
  if (!a.includes('*') && !b.includes('*')) return pa === pb;
  return pa.startsWith(pb) || pb.startsWith(pa);
}
