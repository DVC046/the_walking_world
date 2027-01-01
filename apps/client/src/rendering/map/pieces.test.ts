import { FLOOR } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
// The kit's own statement of it (Vite reads the file as text).
import kit from '../../../../../assets/lib/ground.ts?raw';
import { playSample } from '../../game/sample';
import { cellRect, layGround, layLandmarks, SURFACE } from './pieces';

function causeway() {
  const s = playSample('?play');
  if ('problems' in s) throw new Error(s.problems.join('; '));
  return s.options.map;
}

describe('the ground by the legend', () => {
  it('sets tiles as low as the kit says their surface stands', () => {
    expect(kit).toMatch(new RegExp(`export const SURFACE = ${SURFACE};`));
  });

  it('puts one tile on every cell, cliff on cliff, paving on the road, a wall per pair of ruins, a pillar on one alone, a tree on a tree', () => {
    const map = causeway();
    const layout = layGround(map, () => 3);
    let ruins = 0;
    let trees = 0;
    for (let i = 0; i < map.cells.length; i++) {
      const pieces = layout.byCell[i] ?? [];
      const f = map.cells[i];
      const tile = pieces.filter((p) => p.role === 'ground' || p.role === 'road' || p.role === 'cliff');
      expect(tile).toHaveLength(1);
      expect(tile[0]?.y).toBe(-SURFACE);
      expect(tile[0]?.role).toBe(f === FLOOR.cliff ? 'cliff' : f === FLOOR.road ? 'road' : 'ground');
      if (f === FLOOR.ruin) ruins++;
      if (f === FLOOR.tree) trees++;
      // A tree on a tree's cell, and scenery on the cliffs' tops: up there, out of the way.
      const tree = pieces.find((p) => p.role === 'tree');
      if (f === FLOOR.cliff) expect(tree?.y ?? 3).toBeGreaterThan(2);
      else expect(!!tree).toBe(f === FLOOR.tree);
      for (const p of pieces) expect(p.variant).toBeLessThan(3);
    }
    expect(layout.counts.wall).toBeGreaterThan(0);
    expect(layout.counts.pillar).toBeGreaterThan(0);
    expect(2 * layout.counts.wall + layout.counts.pillar).toBe(ruins);
    expect(trees).toBeGreaterThan(0);
    expect(layout.counts.tree).toBeGreaterThanOrEqual(trees);
  });

  it('looks the same every time for the same map', () => {
    const map = causeway();
    expect(layGround(map, () => 3)).toEqual(layGround(map, () => 3));
  });

  it('gathers the cells under a view, held inside the map', () => {
    const size = { width: 10, height: 20 };
    expect(
      cellRect(
        [
          { x: -5, z: 3.2 },
          { x: 4.5, z: 30 },
        ],
        1,
        size,
      ),
    ).toEqual({ x0: 0, z0: 2, x1: 5, z1: 19 });
    expect(cellRect([{ x: 40, z: 3 }], 1, size)).toBeNull();
  });
});

describe('the landmark', () => {
  it('stands on every landmark anchor of the map, its length along the route', () => {
    const map = causeway();
    expect(map.landmarks.length).toBeGreaterThan(0);
    const placed = layLandmarks(map.landmarks);
    expect(placed.map(({ x, z }) => ({ x, z }))).toEqual(map.landmarks.map(({ x, z }) => ({ x, z })));
    for (const p of placed) expect(p.yaw).toBeCloseTo(Math.PI / 2);
  });
});
