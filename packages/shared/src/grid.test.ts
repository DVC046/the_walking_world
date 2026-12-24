import { describe, expect, it } from 'vitest';
import { cellAt, cellIndex, cellsInRange, connectedGroups, inBounds, manhattan, neighbors } from './grid';

const SIX = { width: 6, height: 6 };

describe('grid', () => {
  it('maps tiles to row-major indices and back', () => {
    expect(cellIndex(SIX, 0, 0)).toBe(0);
    expect(cellIndex(SIX, 5, 0)).toBe(5);
    expect(cellIndex(SIX, 0, 1)).toBe(6);
    expect(cellAt(SIX, 35)).toEqual({ x: 5, y: 5 });
    for (let i = 0; i < 36; i++) {
      const c = cellAt(SIX, i);
      expect(cellIndex(SIX, c.x, c.y)).toBe(i);
    }
    expect(() => cellIndex(SIX, 6, 0)).toThrow(RangeError);
    expect(() => cellAt(SIX, 36)).toThrow(RangeError);
    expect(inBounds(SIX, 2.5, 1)).toBe(false);
  });

  it('gives the orthogonal neighbours on the board, never diagonals', () => {
    expect(neighbors(SIX, 0, 0)).toEqual([
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ]);
    expect(neighbors(SIX, 2, 2)).toEqual([
      { x: 2, y: 1 },
      { x: 3, y: 2 },
      { x: 2, y: 3 },
      { x: 1, y: 2 },
    ]);
  });

  it('lists the tiles within a Manhattan range, clipped to the board', () => {
    expect(cellsInRange(SIX, 2, 2, 0)).toEqual([{ x: 2, y: 2 }]);
    expect(cellsInRange(SIX, 2, 2, 1)).toHaveLength(5);
    expect(cellsInRange(SIX, 2, 2, 2)).toHaveLength(13);
    expect(cellsInRange(SIX, 0, 0, 2)).toHaveLength(6);
    for (const c of cellsInRange(SIX, 4, 1, 2)) expect(manhattan(c, { x: 4, y: 1 })).toBeLessThanOrEqual(2);
  });

  it('finds connected groups, split by gaps', () => {
    // Two modules side by side, one alone across a gap, one touching only diagonally.
    const taken = new Set([
      cellIndex(SIX, 0, 0),
      cellIndex(SIX, 1, 0),
      cellIndex(SIX, 3, 0),
      cellIndex(SIX, 2, 1),
    ]);
    const groups = connectedGroups(SIX, (x, y) => taken.has(cellIndex(SIX, x, y)));
    expect(groups).toEqual([[0, 1], [3], [8]]);
    expect(connectedGroups(SIX, () => true)).toEqual([[...Array(36).keys()]]);
    expect(connectedGroups(SIX, () => false)).toEqual([]);
  });
});
