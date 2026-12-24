// Where a round body can go (docs/systems/worldgen.md#reachability). Its centre moves over points a quarter of a
// cell apart, so a body as wide as a one-cell gap fits through the middle. Never too generous: blocked squares
// have whole coordinates, so the distance to one only rises or only falls between two neighbouring points, and a
// step whose ends are clear is clear all along. After the model in evobloom's worldgen.
import type { Vec2 } from '@ww/shared';
import { blockedAt, type WalkMap } from './map';

/** Points to a cell's side; even, so that a cell's centre is a point. */
export const PER_CELL = 4;
const MIDDLE = PER_CELL / 2;

type Grid = Pick<WalkMap, 'width' | 'height' | 'cells'>;

export interface Reach {
  readonly radius: number;
  /** Can the body's centre stand on the centre of the cell (x, z)? */
  stands(x: number, z: number): boolean;
  /** Can the body lie over the centre of the cell (x, z), so that it touches what is there? */
  covers(x: number, z: number): boolean;
}

/**
 * Where a circle fits, by the index of its point. Which cells it lies over depends only on where in its cell the
 * point is, so they are listed once for each of those places, as steps in the grid with a rim round it.
 */
function clearance(map: Grid, radius: number): (px: number, pz: number) => boolean {
  const rim = Math.ceil(radius) + 1;
  const width = map.width + 2 * rim;
  const blocked = new Uint8Array(width * (map.height + 2 * rim));
  for (let i = 0; i < blocked.length; i++)
    if (blockedAt(map, (i % width) - rim, Math.floor(i / width) - rim)) blocked[i] = 1;
  const under = Array.from({ length: PER_CELL * PER_CELL }, (_, place) => {
    const x = (place % PER_CELL) / PER_CELL;
    const z = Math.floor(place / PER_CELL) / PER_CELL;
    const cells: number[] = [];
    for (let cz = Math.floor(z - radius); cz < z + radius; cz++) {
      for (let cx = Math.floor(x - radius); cx < x + radius; cx++) {
        const dx = Math.max(cx - x, 0, x - cx - 1);
        const dz = Math.max(cz - z, 0, z - cz - 1);
        if (dx * dx + dz * dz < radius * radius) cells.push(cz * width + cx);
      }
    }
    return cells;
  });
  return (px, pz) => {
    const cell = (Math.floor(pz / PER_CELL) + rim) * width + Math.floor(px / PER_CELL) + rim;
    const cells = under[(pz % PER_CELL) * PER_CELL + (px % PER_CELL)] as number[];
    for (let i = 0; i < cells.length; i++) if (blocked[cell + (cells[i] as number)] === 1) return false;
    return true;
  };
}

/** Everywhere a body of `radius` (m) gets from the centre of the cell under `from`. Nowhere, if it does not fit there. */
export function reachFrom(map: Grid, from: Vec2, radius: number): Reach {
  const width = map.width * PER_CELL + 1;
  const height = map.height * PER_CELL + 1;
  const seen = new Uint8Array(width * height);

  const fits = clearance(map, radius);
  const queue: number[] = [];
  const visit = (px: number, pz: number): void => {
    if (px < 0 || pz < 0 || px >= width || pz >= height) return;
    const i = pz * width + px;
    if (seen[i] || !fits(px, pz)) return;
    seen[i] = 1;
    queue.push(i);
  };

  visit(Math.floor(from.x) * PER_CELL + MIDDLE, Math.floor(from.z) * PER_CELL + MIDDLE);
  for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
    const px = i % width;
    const pz = Math.floor(i / width);
    visit(px, pz - 1);
    visit(px + 1, pz);
    visit(px, pz + 1);
    visit(px - 1, pz);
  }

  const reached = (px: number, pz: number): boolean =>
    px >= 0 && pz >= 0 && px < width && pz < height && seen[pz * width + px] === 1;
  return {
    radius,
    stands: (x, z) => reached(x * PER_CELL + MIDDLE, z * PER_CELL + MIDDLE),
    covers: (x, z) => {
      const mx = x * PER_CELL + MIDDLE;
      const mz = z * PER_CELL + MIDDLE;
      const r = radius * PER_CELL;
      const n = Math.floor(r);
      for (let dz = -n; dz <= n; dz++)
        for (let dx = -n; dx <= n; dx++)
          if (dx * dx + dz * dz <= r * r && reached(mx + dx, mz + dz)) return true;
      return false;
    },
  };
}
