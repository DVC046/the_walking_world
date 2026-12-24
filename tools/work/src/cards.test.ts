import { describe, expect, it } from 'vitest';
import { checkCards, globsOverlap, parseMilestone } from './cards.ts';

const SAMPLE = `# M9 · Sample (mvp)

Intro text.

## Lane A

### M9.A1 · First card
- lane: A · size: S · needs: —
- touches: \`packages/game-core/src/ecs/**\`
- read: docs/a.md · docs/b.md#part
- do: Build the thing,
  over two lines.
- done when: a test proves it.

### M9.A2 · Second card
- lane: A · size: M · needs: M9.A1
- touches: packages/game-core/src/clock.ts
- read: docs/a.md
- do: More.
- done when: green.
`;

describe('task cards', () => {
  it('parses a milestone and its cards', () => {
    const m = parseMilestone('M9-sample.md', SAMPLE);
    expect(m).toMatchObject({ number: 9, name: 'Sample', part: 'mvp' });
    expect(m.cards.map((c) => c.id)).toEqual(['M9.A1', 'M9.A2']);
    expect(m.cards[0]).toMatchObject({
      lane: 'A',
      size: 'S',
      needs: [],
      touches: ['packages/game-core/src/ecs/**'],
      read: ['docs/a.md', 'docs/b.md#part'],
      do: 'Build the thing, over two lines.',
    });
    expect(m.cards[1]?.needs).toEqual(['M9.A1']);
    expect(checkCards([m])).toEqual([]);
  });

  it('finds unknown needs, cycles and missing fields', () => {
    const broken = SAMPLE.replace('needs: —', 'needs: M9.A2').replace(
      '- read: docs/a.md\n- do: More.',
      '- do: More.',
    );
    const problems = checkCards([parseMilestone('M9-sample.md', broken)]).map((p) => p.problem);
    expect(problems.some((p) => p.startsWith('cycle'))).toBe(true);
    expect(problems).toContain('no "read" (the read set that bounds its orientation)');
  });

  it('reads a hold, and refuses a free card that needs a held one', () => {
    const held = SAMPLE.replace('needs: —', 'needs: — · hold: after the MVP');
    const m = parseMilestone('M9-sample.md', held);
    expect(m.cards.map((c) => c.hold)).toEqual(['after the MVP', '']);
    expect(checkCards([m]).map((p) => p.problem)).toEqual(['needs M9.A1, which is on hold']);
    const both = held.replace('needs: M9.A1', 'needs: M9.A1 · hold: with A1');
    expect(checkCards([parseMilestone('M9-sample.md', both)])).toEqual([]);
  });

  it('tells overlapping path globs apart', () => {
    expect(globsOverlap('packages/game-core/src/**', 'packages/game-core/src/clock.ts')).toBe(true);
    expect(globsOverlap('apps/client/src/ui/**', 'apps/server/**')).toBe(false);
    expect(globsOverlap('docs/a.md', 'docs/a.md')).toBe(true);
  });
});
