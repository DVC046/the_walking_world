import { describe, expect, it } from 'vitest';
import { parseMilestone } from './cards.ts';
import { cardScopes, checkOutgoing, lostClaims } from './guard.ts';
import { concerns, formatNote, holds, isOpen, type Note } from './notes.ts';
import type { Board, Record_ } from './state.ts';

const SAMPLE = `# M9 · Sample (mvp)

### M9.A1 · First
- lane: A · size: S · needs: —
- touches: a/**
- read: docs/a.md
- do: One.
- done when: green.

### M9.A2 · Second
- lane: A · size: S · needs: —
- touches: b/**
- read: docs/a.md
- do: Two.
- done when: green.

### M9.A3 · Third
- lane: A · size: S · needs: —
- touches: c/**
- read: docs/a.md
- do: Three.
- done when: green.
`;

function records(entries: Record<string, Record<string, string>>): Map<string, Record_> {
  return new Map(
    Object.entries(entries).map(([task, f]) => [task, { task, by: f.by ?? '?', fields: { task, ...f } }]),
  );
}

function boardOf(claims: Record<string, Record<string, string>>, done: Record<string, string> = {}): Board {
  const m = parseMilestone('docs/milestones/M9-sample.md', SAMPLE);
  return {
    root: '',
    milestones: [m],
    cards: new Map(m.cards.map((c) => [c.id, c])),
    claims: records(claims),
    done: records(Object.fromEntries(Object.entries(done).map(([id, by]) => [id, { by }]))),
  };
}

const alice = { name: 'alice', slot: 0 };
const bob = { name: 'bob', slot: 1 };
const commit = (subject: string) => ({ hash: 'abcdef1234', subject });

describe('cardScopes', () => {
  it('reads the cards a subject names', () => {
    expect(cardScopes('feat(M1.D1): the host seam')).toEqual(['M1.D1']);
    expect(cardScopes('fix(M1.A1, M1.A2)!: both')).toEqual(['M1.A1', 'M1.A2']);
    expect(cardScopes('chore(work): claim M1.D1 (dvc046)')).toEqual([]);
    expect(cardScopes('docs: status')).toEqual([]);
  });
});

describe('checkOutgoing', () => {
  const board = boardOf(
    { 'M9.A1': { by: 'alice', slot: '0' }, 'M9.A2': { by: 'bob', slot: '1', with: 'alice' } },
    { 'M9.A3': 'bob' },
  );

  it('lets through cards you hold, cards shared with you and done cards', () => {
    const ok = [
      'feat(M9.A1): mine',
      'fix(M9.A2): shared with me',
      'fix(M9.A3): a follow-up',
      'feat(look): no card',
    ];
    expect(checkOutgoing(board, ok.map(commit), alice)).toEqual([]);
  });

  it("refuses someone else's card and a card nobody claimed", () => {
    const empty = boardOf({});
    expect(checkOutgoing(board, [commit('feat(M9.A1): oops')], bob)[0]?.problem).toBe(
      'M9.A1 is claimed by alice',
    );
    expect(checkOutgoing(empty, [commit('feat(M9.A1): early')], bob)[0]?.problem).toMatch(/not claimed/);
  });

  it('refuses the same name in another slot: another clone', () => {
    const twin = { name: 'alice', slot: 2 };
    expect(checkOutgoing(board, [commit('feat(M9.A1): twin')], twin)[0]?.problem).toMatch(
      /slot 0, not this clone/,
    );
  });
});

describe('lostClaims', () => {
  it('names claims that changed hands, were released or recorded done by someone else', () => {
    const before = records({
      'M9.A1': { by: 'bob', slot: '1' },
      'M9.A2': { by: 'bob', slot: '1' },
      'M9.A3': { by: 'bob', slot: '1' },
    });
    const after = boardOf({ 'M9.A1': { by: 'alice', slot: '0' } }, { 'M9.A3': 'alice' });
    expect(lostClaims(before, after, bob)).toEqual([
      { card: 'M9.A1', now: 'claimed by alice' },
      { card: 'M9.A2', now: 'released by someone else' },
      { card: 'M9.A3', now: 'recorded done by alice' },
    ]);
    expect(lostClaims(before, boardOf({}, { 'M9.A1': 'bob', 'M9.A2': 'bob', 'M9.A3': 'bob' }), bob)).toEqual(
      [],
    );
  });
});

describe('notes', () => {
  const note = (n: Partial<Note> & Pick<Note, 'id' | 'kind' | 'by'>): Note => ({
    at: '2026-10-30T12:00',
    text: 't',
    ...n,
  });
  const board = boardOf({ 'M9.A1': { by: 'alice', slot: '0' }, 'M9.A3': { by: 'bob', slot: '1' } });

  it('keeps a question open until a reply', () => {
    const q = note({ id: 'bob-0001', kind: 'question', by: 'bob', to: 'alice' });
    expect(isOpen(q, [q], board)).toBe(true);
    const r = note({ id: 'alice-0002', kind: 'reply', by: 'alice', re: 'bob-0001', to: 'bob' });
    expect(isOpen(q, [q, r], board)).toBe(false);
  });

  it('closes a wait when the card it waits on is done or its own card is let go', () => {
    const w = note({ id: 'bob-0003', kind: 'wait', by: 'bob', card: 'M9.A3', on: 'M9.A1' });
    expect(isOpen(w, [w], board)).toBe(true);
    expect(isOpen(w, [w], boardOf({ 'M9.A3': { by: 'bob' } }, { 'M9.A1': 'alice' }))).toBe(false);
    expect(isOpen(w, [w], boardOf({ 'M9.A1': { by: 'alice' } }))).toBe(false);
  });

  it('finds what concerns a person', () => {
    const notes = [
      note({ id: 'bob-1', kind: 'question', by: 'bob', to: 'alice' }),
      note({ id: 'bob-2', kind: 'wait', by: 'bob', card: 'M9.A3', on: 'M9.A1' }),
      note({ id: 'bob-3', kind: 'info', by: 'bob', card: 'M9.A1' }),
      note({ id: 'bob-4', kind: 'question', by: 'bob', to: 'all' }),
      note({ id: 'bob-5', kind: 'question', by: 'bob', to: 'carol' }),
      note({ id: 'alice-6', kind: 'question', by: 'alice', to: 'bob' }),
      note({ id: 'carol-7', kind: 'reply', by: 'carol', re: 'alice-6' }),
    ];
    const forAlice = notes.filter((n) => concerns(n, alice, notes, board)).map((n) => n.id);
    expect(forAlice).toEqual(['bob-1', 'bob-2', 'bob-3', 'bob-4', 'carol-7']);
  });

  it('holds: by name and slot, or shared', () => {
    const b = boardOf({ 'M9.A1': { by: 'alice', slot: '0', with: 'bob, carol' }, 'M9.A2': { by: 'alice' } });
    expect(holds(b, 'M9.A1', alice)).toBe(true);
    expect(holds(b, 'M9.A1', bob)).toBe(true);
    expect(holds(b, 'M9.A1', { name: 'alice', slot: 1 })).toBe(false);
    expect(holds(b, 'M9.A2', { name: 'alice', slot: 3 })).toBe(true);
  });

  it('formats one line', () => {
    const q = note({ id: 'bob-1', kind: 'question', by: 'bob', to: 'alice', card: 'M9.A1', text: 'where?' });
    expect(formatNote(q, Date.parse('2026-10-30T14:00Z'))).toBe(
      '? bob-1  bob → alice · M9.A1 · 2h ago: where?',
    );
  });
});
