// Finding the way (docs/systems/hollow.md#chase): a Hollow that sees its target goes straight at it; one that does
// not follows a flow field, the steps from every open cell to the target's cell (a fill over the map by cost, eight
// ways, never cutting a blocked corner, settled only as far as its readers ask), made again only when the target
// stands in another cell. A wide body (radius `WIDE` and more) reads a field of its own that never leads it through a
// gap one cell wide, which the movement refuses it. The field is a cache of the positions, not state: a replay that
// makes it afresh walks the same way.
import { cellBlocks, type Grid } from '../move/collide';

/** How far a body looks for a straight way, in m; beyond it the field leads. */
export const SIGHT = 16;
/**
 * A body this wide or wider (its radius, m) fills a gap one cell wide, which the movement never passes: it follows a
 * wide field (`createFlowField(grid, true)`).
 */
export const WIDE = 0.5;
/** The step along a sight line, in m. */
const SIGHT_STEP = 0.5;

export interface FlowField {
  /** Whether it leads a wide body: never through a gap one cell wide. */
  readonly wide: boolean;
  /** The target's cell, −1 before the first fill. */
  cell: number;
  /**
   * Steps ×2 (a diagonal costs 3) from each cell to the target's; −1 where it cannot reach. Final only for the cells
   * the fill has settled (below `at`): read it through `flowAt` and `flowAwayAt`, which settle what they read.
   */
  readonly cost: Int32Array;
  /** The fill under way: four buckets of cells by cost (mod 4), grown as needed, and their sizes. */
  buckets: Int32Array[];
  readonly sizes: Int32Array;
  /** The next cost to settle: every cell cheaper than this is final. */
  at: number;
  /** Cells waiting in the buckets; none: the field is whole. */
  pending: number;
}

export function createFlowField(grid: Grid, wide = false): FlowField {
  return {
    wide,
    cell: -1,
    cost: new Int32Array(grid.width * grid.height).fill(-1),
    buckets: [0, 1, 2, 3].map(() => new Int32Array(64)),
    sizes: new Int32Array(4),
    at: 0,
    pending: 0,
  };
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/**
 * The ways out of each cell of a map, a bit per neighbour (bit k for `DX[k]`, `DZ[k]`): set when that neighbour lies on
 * the map and is open and, for a diagonal, neither corner beside it is blocked; for a wide body a straight step also
 * needs a side free: not a blocked cell beside both its ends' left and right (a gap one cell wide, or staggered
 * corners one cell apart). A step is a way both ways. Made once per map and kept by its cells (a map's cells never
 * change once built).
 */
const movesByCells = new WeakMap<Uint8Array, Uint8Array>();
const wideMovesByCells = new WeakMap<Uint8Array, Uint8Array>();

function movesOf(grid: Grid, wide: boolean): Uint8Array {
  const kept = wide ? wideMovesByCells : movesByCells;
  const known = kept.get(grid.cells);
  if (known) return known;
  const moves = new Uint8Array(grid.width * grid.height);
  for (let z0 = 0; z0 < grid.height; z0++)
    for (let x0 = 0; x0 < grid.width; x0++) {
      let bits = 0;
      for (let k = 0; k < 8; k++) {
        const x1 = x0 + (DX[k] as number);
        const z1 = z0 + (DZ[k] as number);
        if (cellBlocks(grid, x1, z1)) continue;
        if (k >= 4 && (cellBlocks(grid, x1, z0) || cellBlocks(grid, x0, z1))) continue;
        if (wide && k < 4 && narrowStep(grid, x0, z0, x1, z1)) continue;
        bits |= 1 << k;
      }
      moves[z0 * grid.width + x0] = bits;
    }
  kept.set(grid.cells, moves);
  return moves;
}

/** Whether the straight step between two open neighbours passes a gap one cell wide: blocked on both sides. */
function narrowStep(grid: Grid, x0: number, z0: number, x1: number, z1: number): boolean {
  // The side: across the step (a step along x looks along z).
  const sx = z1 - z0;
  const sz = x1 - x0;
  const left = cellBlocks(grid, x0 + sx, z0 + sz) || cellBlocks(grid, x1 + sx, z1 + sz);
  return left && (cellBlocks(grid, x0 - sx, z0 - sz) || cellBlocks(grid, x1 - sx, z1 - sz));
}

/** A neighbour's offset in the cells, by bit (reused). */
const offset = new Int32Array(8);

/**
 * Aims the field at the cell under (x, z), unless it already leads there: the cheapest way from each cell, two costs
 * (2 straight, 3 diagonal). The fill is lazy: it settles cells in the order of their cost (a bucket per cost, four in
 * turn: no move costs more than 3), each once, only as far as a reader needs (`settle`); a settled cost is the
 * cheapest, so equal maps and targets give equal ways whatever the order inside a bucket and however far it went.
 */
export function aimFlow(field: FlowField, grid: Grid, x: number, z: number): void {
  const cx = Math.min(Math.max(Math.floor(x), 0), grid.width - 1);
  const cz = Math.min(Math.max(Math.floor(z), 0), grid.height - 1);
  const target = cz * grid.width + cx;
  if (field.cell === target) return;
  field.cell = target;
  field.cost.fill(-1);
  field.sizes.fill(0);
  field.at = 0;
  field.pending = 0;
  if (cellBlocks(grid, cx, cz)) return;
  field.cost[target] = 0;
  (field.buckets[0] as Int32Array)[0] = target;
  field.sizes[0] = 1;
  field.pending = 1;
}

/**
 * Settles the field until the cost of `cell` is final and so is every cost up to it and `ahead` more (a neighbour's
 * is at most 3 more), or the fill is whole. Returns the cell's final cost (−1: it cannot reach the target).
 */
function settle(field: FlowField, grid: Grid, cell: number, ahead: number): number {
  const { cost, sizes } = field;
  let pending = field.pending;
  let c = field.at;
  if (pending === 0 || ((cost[cell] as number) >= 0 && (cost[cell] as number) + ahead < c))
    return cost[cell] as number;
  const moves = movesOf(grid, field.wide);
  for (let k = 0; k < 8; k++) offset[k] = (DZ[k] as number) * grid.width + (DX[k] as number);
  const buckets = field.buckets;
  while (pending > 0) {
    const here = cost[cell] as number;
    if (here >= 0 && here + ahead < c) break;
    // Settle the cells of cost c: each passes its cost on to its neighbours (+2 straight, +3 diagonal), so into the
    // buckets of c + 2 and c + 3, never into this one.
    const b = c & 3;
    const bucket = buckets[b] as Int32Array;
    const size = sizes[b] as number;
    sizes[b] = 0;
    pending -= size;
    for (let q = 0; q < size; q++) {
      const from = bucket[q] as number;
      if (cost[from] !== c) continue;
      const bits = moves[from] as number;
      for (let k = 0; k < 8; k++) {
        if ((bits & (1 << k)) === 0) continue;
        const next = from + (offset[k] as number);
        const c1 = k >= 4 ? c + 3 : c + 2;
        const was = cost[next] as number;
        if (was >= 0 && was <= c1) continue;
        cost[next] = c1;
        const nb = c1 & 3;
        const at = sizes[nb] as number;
        let into = buckets[nb] as Int32Array;
        // A cell joins a bucket only when its cost drops, so a bucket never holds a cell twice: the cells are room enough.
        if (at === into.length) {
          const grown = new Int32Array(Math.min(into.length * 2, cost.length));
          grown.set(into);
          buckets[nb] = grown;
          into = grown;
        }
        into[at] = next;
        sizes[nb] = at + 1;
        pending++;
      }
    }
    c++;
  }
  field.at = c;
  field.pending = pending;
  return cost[cell] as number;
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
  const cell = z0 * grid.width + x0;
  // The neighbours a body can step to cost at most 3 more than here; the rest are blocked (−1) or unsettled and dearer.
  const here = settle(field, grid, cell, 3);
  if (here < 0 && !field.wide) return false;
  // A wide body where its field does not reach (in a narrow gap): out to the cheapest neighbour it can step to.
  const ways = movesOf(grid, field.wide && here >= 0)[cell] as number;
  let best = here < 0 ? Number.MAX_SAFE_INTEGER : here;
  let bx = 0;
  let bz = 0;
  for (let k = 0; k < 8; k++) {
    if ((ways & (1 << k)) === 0) continue;
    const x1 = x0 + (DX[k] as number);
    const z1 = z0 + (DZ[k] as number);
    const next = z1 * grid.width + x1;
    const c = here < 0 ? settle(field, grid, next, 0) : (field.cost[next] as number);
    if (c >= 0 && c < best) {
      best = c;
      bx = x1;
      bz = z1;
    }
  }
  if (best === here || best === Number.MAX_SAFE_INTEGER) return false;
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
  const cell = z0 * grid.width + x0;
  // The neighbours a body can step to cost at most 3 more than here, all settled; a blocked one stays −1.
  const here = settle(field, grid, cell, 3);
  if (here < 0) return false;
  const ways = movesOf(grid, field.wide)[cell] as number;
  let best = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < 8; k++) {
    if ((ways & (1 << k)) === 0) continue;
    const x1 = x0 + (DX[k] as number);
    const z1 = z0 + (DZ[k] as number);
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
