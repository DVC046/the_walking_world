// The map's cell geometry (docs/game/06-generation.md#the-map): a cell is (x, y), x east, y south;
// adjacency is the four orthogonal neighbours; range N is Manhattan distance ≤ N. Pure integer helpers
// shared by the generator, the rules and the client.

export interface Cell {
  x: number;
  y: number;
}

export interface GridSize {
  width: number;
  height: number;
}

/** The four orthogonal steps, in a fixed order (north, east, south, west) so iteration is stable. */
export const ORTHOGONAL: readonly Cell[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export function inBounds(size: GridSize, x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < size.width && y < size.height;
}

/** Row-major index of a tile: `y * width + x`. */
export function cellIndex(size: GridSize, x: number, y: number): number {
  if (!inBounds(size, x, y))
    throw new RangeError(`cell (${x}, ${y}) is outside ${size.width}×${size.height}`);
  return y * size.width + x;
}

export function cellAt(size: GridSize, index: number): Cell {
  if (!Number.isInteger(index) || index < 0 || index >= size.width * size.height) {
    throw new RangeError(`index ${index} is outside ${size.width}×${size.height}`);
  }
  return { x: index % size.width, y: Math.floor(index / size.width) };
}

export function manhattan(a: Cell, b: Cell): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** The orthogonal neighbours of a tile that are on the board, in `ORTHOGONAL` order. */
export function neighbors(size: GridSize, x: number, y: number): Cell[] {
  const out: Cell[] = [];
  for (const step of ORTHOGONAL) {
    const nx = x + step.x;
    const ny = y + step.y;
    if (inBounds(size, nx, ny)) out.push({ x: nx, y: ny });
  }
  return out;
}

/**
 * Every tile on the board within Manhattan distance `range` of (x, y), the tile itself included
 * (range 0), in row-major order.
 */
export function cellsInRange(size: GridSize, x: number, y: number, range: number): Cell[] {
  const out: Cell[] = [];
  for (let cy = Math.max(0, y - range); cy <= Math.min(size.height - 1, y + range); cy++) {
    const reach = range - Math.abs(cy - y);
    for (let cx = Math.max(0, x - reach); cx <= Math.min(size.width - 1, x + reach); cx++) {
      out.push({ x: cx, y: cy });
    }
  }
  return out;
}

/**
 * Groups of orthogonally connected tiles among those `member` accepts (networks of linked modules,
 * regions of buildable ground). Each group lists row-major indices in ascending order; groups are
 * ordered by their first index.
 */
export function connectedGroups(size: GridSize, member: (x: number, y: number) => boolean): number[][] {
  const seen = new Uint8Array(size.width * size.height);
  const groups: number[][] = [];
  for (let start = 0; start < seen.length; start++) {
    const origin = cellAt(size, start);
    if (seen[start] || !member(origin.x, origin.y)) continue;
    const group: number[] = [];
    const queue = [start];
    seen[start] = 1;
    while (queue.length > 0) {
      const index = queue.pop() as number;
      group.push(index);
      const cell = cellAt(size, index);
      for (const n of neighbors(size, cell.x, cell.y)) {
        const ni = cellIndex(size, n.x, n.y);
        if (!seen[ni] && member(n.x, n.y)) {
          seen[ni] = 1;
          queue.push(ni);
        }
      }
    }
    groups.push(group.sort((a, b) => a - b));
  }
  return groups;
}
