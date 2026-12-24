// The docs' own invariants: task cards, work records and ADRs (docs/project/collaboration.md).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkCards, loadBoard, loadNotes, measureReadSet } from '@ww/work';
import { describe, expect, it } from 'vitest';
import { readAdrs } from './generate.ts';
import { ROOT } from './paths.ts';

describe('task cards (docs/milestones)', () => {
  const board = loadBoard(ROOT);

  it('are well formed, with known needs and no cycles', () => {
    expect(checkCards(board.milestones).map((p) => `${p.id}: ${p.problem}`)).toEqual([]);
  });

  it('name read sets that exist', () => {
    const missing = [...board.cards.values()].flatMap((c) =>
      measureReadSet(ROOT, c.read)
        .filter((i) => i.missing)
        .map((i) => `${c.id}: ${i.ref}`),
    );
    expect(missing).toEqual([]);
  });

  it('records (work/claims, work/done) refer to known cards, and none is both', () => {
    const unknown = [...board.claims.keys(), ...board.done.keys()].filter((id) => !board.cards.has(id));
    expect(unknown).toEqual([]);
    expect([...board.claims.keys()].filter((id) => board.done.has(id))).toEqual([]);
  });

  it('notes (work/notes) name known cards and notes, and carry text', () => {
    const notes = loadNotes(ROOT);
    const ids = new Set(notes.map((n) => n.id));
    const problems = notes.flatMap((n) => [
      ...(n.card && !board.cards.has(n.card) ? [`${n.id}: unknown card ${n.card}`] : []),
      ...(n.re && !ids.has(n.re) ? [`${n.id}: replies to unknown note ${n.re}`] : []),
      ...(n.text ? [] : [`${n.id}: no text`]),
    ]);
    expect(problems).toEqual([]);
  });

  it('mark the MVP boundary: MVP milestones come before full-game ones', () => {
    const parts = board.milestones.map((m) => m.part);
    expect(parts.indexOf('full') === -1 || parts.lastIndexOf('mvp') < parts.indexOf('full')).toBe(true);
  });
});

describe('ADRs (docs/adr)', () => {
  const adrs = readAdrs();

  it('have unique numbers matching their file names', () => {
    const numbers = adrs.map((a) => a.number);
    expect(numbers.filter((n, i) => numbers.indexOf(n) !== i)).toEqual([]);
    expect(adrs.filter((a) => !a.file.startsWith(a.number)).map((a) => a.file)).toEqual([]);
  });

  it('follow the template', () => {
    const bad = adrs.filter((a) => {
      const text = readFileSync(join(ROOT, 'docs', 'adr', a.file), 'utf8');
      return (
        !['## Context', '## Decision', '## Consequences'].every((h) => text.includes(h)) ||
        a.status.startsWith('(')
      );
    });
    expect(bad.map((a) => a.file)).toEqual([]);
  });
});
