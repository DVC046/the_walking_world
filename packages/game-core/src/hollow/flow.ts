// Finding the way (docs/systems/hollow.md#chase): a Hollow that sees its target goes straight at it; one that does
// not follows a flow field, the steps from every open cell to the target's cell (a breadth-first fill over the map,
// eight ways, never cutting a blocked corner), made again only when the target stands in another cell. The field is a
// cache of the positions, not state: a replay that makes it afresh walks the same way.
import { cellBlocks, type Grid } from '../move/collide';

/** How far a body looks for a straight way, in m; beyond it the field leads. */
export const SIGHT = 16;
/** The step along a sight line, in m. */
const SIGHT_STEP = 0.5;

export interface FlowField {
  /** The target's cell, −1 before the first fill. */
  cell: number;
  /** Steps ×2 (a diagonal costs 3) from each cell to the target's; −1 where it cannot reach. */
  readonly cost: Int32Array;
  /** The fill's queue (reused). */
  readonly queue: Int32Array;
}

export function createFlowField(grid: Grid): FlowField {
  const n = grid.width * grid.height;
  return { cell: -1, cost: new Int32Array(n).fill(-1), queue: new Int32Array(n) };
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/**
 * Fills the field toward the cell under (x, z), unless it already leads there: two costs (2 straight, 3 diagonal),
 * relaxed from a queue of cells whose cost dropped until none does, so equal maps and targets give equal fields.
 */
export function aimFlow(field: FlowField, grid: Grid, x: number, z: number): void {
  const cx = Math.min(Math.max(Math.floor(x), 0), grid.width - 1);
  const cz = Math.min(Math.max(Math.floor(z), 0), grid.height - 1);
  const target = cz * grid.width + cx;
  if (field.cell === target) return;
  field.cell = target;
  const { cost, queue } = field;
  cost.fill(-1);
  if (cellBlocks(grid, cx, cz)) return;
  cost[target] = 0;
  let head = 0;
  let tail = 0;
  queue[tail++] = target;
  const n = cost.length;
  const inQueue = scratchFlags(n);
  inQueue.fill(0);
  inQueue[target] = 1;
  while (head !== tail) {
    const cell = queue[head] as number;
    head = head + 1 === n ? 0 : head + 1;
    inQueue[cell] = 0;
    const x0 = cell % grid.width;
    const z0 = (cell - x0) / grid.width;
    const c0 = cost[cell] as number;
    for (let k = 0; k < 8; k++) {
      const x1 = x0 + (DX[k] as number);
      const z1 = z0 + (DZ[k] as number);
      if (cellBlocks(grid, x1, z1)) continue;
      if (k >= 4 && (cellBlocks(grid, x1, z0) || cellBlocks(grid, x0, z1))) continue;
      const next = z1 * grid.width + x1;
      const c1 = c0 + (k >= 4 ? 3 : 2);
      const was = cost[next] as number;
      if (was >= 0 && was <= c1) continue;
      cost[next] = c1;
      if (inQueue[next] === 0) {
        inQueue[next] = 1;
        queue[tail] = next;
        tail = tail + 1 === n ? 0 : tail + 1;
      }
    }
  }
}

let flags = new Uint8Array(0);
function scratchFlags(n: number): Uint8Array {
  if (flags.length < n) flags = new Uint8Array(n);
  return flags.length === n ? flags : flags.subarray(0, n);
}

/**
 * The way down the field from (x, z) as a unit vector into `out`, toward the cheapest neighbour cell's centre;
 * false where the field does not reach (the caller goes straight).
 */
export function flowAt(
  field: FlowField,
  grid: Grid,
  x: number,
  z: number,
  out: { x: number; z: number },
): boolean {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  if (x0 < 0 || z0 < 0 || x0 >= grid.width || z0 >= grid.height) return false;
  const here = field.cost[z0 * grid.width + x0] as number;
  if (here < 0) return false;
  let best = here;
  let bx = 0;
  let bz = 0;
  for (let k = 0; k < 8; k++) {
    const x1 = x0 + (DX[k] as number);
    const z1 = z0 + (DZ[k] as number);
    if (x1 < 0 || z1 < 0 || x1 >= grid.width || z1 >= grid.height) continue;
    if (k >= 4 && (cellBlocks(grid, x1, z0) || cellBlocks(grid, x0, z1))) continue;
    const c = field.cost[z1 * grid.width + x1] as number;
    if (c >= 0 && c < best) {
      best = c;
      bx = x1;
      bz = z1;
    }
  }
  if (best === here) return false;
  const dx = bx + 0.5 - x;
  const dz = bz + 0.5 - z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d === 0) return false;
  out.x = dx / d;
  out.z = dz / d;
  return true;
}

/**
 * The way up the field from (x, z), away from its target, as a unit vector into `out`: toward the neighbour cell's
 * centre that lies farther from the target by the field and nearest the way (ax, az), never into a wall or across a
 * blocked corner; false where no neighbour lies farther (a dead end: the caller backs straight off).
 */
export function flowAwayAt(
  field: FlowField,
  grid: Grid,
  x: number,
  z: number,
  ax: number,
  az: number,
  out: { x: number; z: number },
): boolean {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  if (x0 < 0 || z0 < 0 || x0 >= grid.width || z0 >= grid.height) return false;
  const here = field.cost[z0 * grid.width + x0] as number;
  if (here < 0) return false;
  let best = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < 8; k++) {
    const x1 = x0 + (DX[k] as number);
    const z1 = z0 + (DZ[k] as number);
    if (x1 < 0 || z1 < 0 || x1 >= grid.width || z1 >= grid.height) continue;
    if (k >= 4 && (cellBlocks(grid, x1, z0) || cellBlocks(grid, x0, z1))) continue;
    if ((field.cost[z1 * grid.width + x1] as number) <= here) continue;
    const dx = x1 + 0.5 - x;
    const dz = z1 + 0.5 - z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d === 0) continue;
    const along = (dx * ax + dz * az) / d;
    if (along > best) {
      best = along;
      out.x = dx / d;
      out.z = dz / d;
    }
  }
  return best > Number.NEGATIVE_INFINITY;
}

/**
 * Whether a body of radius `r` sees (tx, tz) from (x, z): no blocked cell under the line or under its two edges,
 * sampled every half metre, within `SIGHT` m.
 */
export function seesStraight(grid: Grid, x: number, z: number, tx: number, tz: number, r: number): boolean {
  const dx = tx - x;
  const dz = tz - z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > SIGHT) return false;
  if (d === 0) return true;
  const ux = dx / d;
  const uz = dz / d;
  // The edges: the radius to either side, a little inside so a body sliding along a wall still sees past it.
  const ex = -uz * r * 0.9;
  const ez = ux * r * 0.9;
  const n = Math.ceil(d / SIGHT_STEP);
  for (let i = 1; i <= n; i++) {
    const t = (d * i) / n;
    const px = x + ux * t;
    const pz = z + uz * t;
    if (cellBlocks(grid, Math.floor(px), Math.floor(pz))) return false;
    if (cellBlocks(grid, Math.floor(px + ex), Math.floor(pz + ez))) return false;
    if (cellBlocks(grid, Math.floor(px - ex), Math.floor(pz - ez))) return false;
  }
  return true;
}
