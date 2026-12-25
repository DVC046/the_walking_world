// The flow field's width (card M5.A7): a wide body's field never leads through a gap one cell wide, which the
// movement refuses it; a narrow body's does.
import { FLOOR } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import type { Grid } from '../move/collide';
import { aimFlow, createFlowField, flowAt } from './flow';

/** A map from rows (north first): `#` blocks, `.` is open. */
function gridOf(rows: readonly string[]): Grid {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const cells = new Uint8Array(width * height);
  rows.forEach((row, k) => {
    for (let x = 0; x < width; x++)
      cells[(height - 1 - k) * width + x] = row[x] === '#' ? FLOOR.ruin : FLOOR.ash;
  });
  return { width, height, cells };
}

/** A wall across the map with a gap one cell wide at x 4, and a way round past its east end. */
const GAP = gridOf([
  '..........', // z 6
  '..........',
  '..........',
  '####.###..', // z 3
  '..........',
  '..........',
  '..........', // z 0
]);

/** The way from (x, z) toward (5, 6), or null where the field does not lead. */
function way(grid: Grid, wide: boolean, x: number, z: number): { x: number; z: number } | null {
  const field = createFlowField(grid, wide);
  aimFlow(field, grid, 4.5, 6.5);
  const out = { x: 0, z: 0 };
  return flowAt(field, grid, x, z, out) ? out : null;
}

describe('the flow field for a wide body', () => {
  it('leads a narrow body straight through the gap', () => {
    const d = way(GAP, false, 4.5, 1.5);
    expect(d?.x).toBeCloseTo(0);
    expect(d?.z).toBeCloseTo(1);
  });

  it('leads a wide body round, never into the gap', () => {
    const d = way(GAP, true, 4.5, 1.5);
    expect(d).not.toBeNull();
    expect(d?.x ?? 0).toBeGreaterThan(0.5);
    // Below the gap, it never steps north into it.
    const below = way(GAP, true, 4.5, 2.5);
    expect(below?.x ?? 0).toBeGreaterThan(0.5);
  });

  it('takes staggered corners one cell apart for a gap as narrow', () => {
    // (2, 2) and (4, 3) block: the step north from (3, 2) to (3, 3) passes between their corners, 1 m apart.
    const grid = gridOf(['........', '........', '........', '....#...', '..#.....', '........', '........']);
    const toward = (wide: boolean) => {
      const field = createFlowField(grid, wide);
      aimFlow(field, grid, 3.5, 6.5);
      const out = { x: 0, z: 0 };
      return flowAt(field, grid, 3.5, 2.5, out) ? out : null;
    };
    expect(toward(false)?.z).toBeCloseTo(1);
    const wide = toward(true);
    expect(wide).not.toBeNull();
    expect(Math.abs(wide?.x ?? 0)).toBeGreaterThan(0.5);
  });

  it('leads a wide body out of a gap it stands in', () => {
    const d = way(GAP, true, 4.5, 3.5);
    expect(d).not.toBeNull();
  });

  it('has no way where only a gap one cell wide leads', () => {
    const shut = gridOf(['..........', '####.#####', '..........']);
    const field = createFlowField(shut, true);
    aimFlow(field, shut, 4.5, 2.5);
    expect(flowAt(field, shut, 4.5, 0.5, { x: 0, z: 0 })).toBe(false);
    const narrow = createFlowField(shut);
    aimFlow(narrow, shut, 4.5, 2.5);
    expect(flowAt(narrow, shut, 4.5, 0.5, { x: 0, z: 0 })).toBe(true);
  });
});
