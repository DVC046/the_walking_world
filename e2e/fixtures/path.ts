// The GameDriver's way finder (docs/systems/testing.md#the-gamedriver): a path over the map a spec plays, built in Node
// from the same sample function the play screen calls (apps/client/src/game/sample.ts), so `moveTo(site)` walks round
// cliffs, ruins and trees as a player would. It reads the map's cells only (never the world): a breadth-first search
// over cells with a cell of clearance on every side (none where that finds no way), cut down to the corners a straight
// walk can join. Loaded through tsx (`replayInNode`'s reason: the game's JSON content).
import { playSample } from '../../apps/client/src/game/sample';
import { type KitRole, layGround } from '../../apps/client/src/rendering/map/pieces';

export interface Point {
  x: number;
  z: number;
}

/** worldgen's FLOOR: cliff, ruin, tree and the ash under a model block (packages/worldgen/src/map.ts `blocks`). */
const BLOCKING = new Set([3, 4, 5, 6]);

/**
 * The corners of a walk from `from` to `to` on the map the play screen's query `search` opens, `to` last; throws when
 * the map has no way there.
 */
export function pathOn(search: string, from: Point, to: Point): Point[] {
  const built = playSample(`?${search}`);
  if ('problems' in built) throw new Error(`no sample for '${search}': ${built.problems.join('; ')}`);
  const { width, height, cells } = built.options.map;
  const blocked = (x: number, z: number) =>
    x < 0 || z < 0 || x >= width || z >= height || BLOCKING.has(cells[z * width + x] ?? 3);
  const roomy = (x: number, z: number) => {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) if (blocked(x + dx, z + dz)) return false;
    return true;
  };
  const start = { x: Math.floor(from.x), z: Math.floor(from.z) };
  const goal = { x: Math.floor(to.x), z: Math.floor(to.z) };
  // The ends may stand in a narrow place: they need only be open. The goal may be a site, whose model blocks its cell
  // and the cells round it (SITE_BLOCK): the way crosses them to its centre, the walk stops at the model's edge.
  const reach = blocked(goal.x, goal.z) ? 1 : 0;
  const isEnd = (x: number, z: number) =>
    (x === start.x && z === start.z) || (Math.abs(x - goal.x) <= reach && Math.abs(z - goal.z) <= reach);
  const found =
    breadthFirst(width, height, start, goal, (x, z) => isEnd(x, z) || roomy(x, z)) ??
    breadthFirst(width, height, start, goal, (x, z) => isEnd(x, z) || !blocked(x, z));
  if (!found) throw new Error(`no way on ${search} from (${from.x}, ${from.z}) to (${to.x}, ${to.z})`);
  // A straight line between two corners crosses only open cells (sampled a third of a cell apart).
  const ok = (x: number, z: number) => isEnd(x, z) || roomy(x, z);
  const sees = (a: Point, b: Point) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 3);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(a.x + ((b.x - a.x) * i) / n);
      const z = Math.round(a.z + ((b.z - a.z) * i) / n);
      if (!ok(x, z)) return false;
    }
    return true;
  };
  const corners: Point[] = [];
  let i = 0;
  while (i < found.length - 1) {
    let j = found.length - 1;
    while (j > i + 1 && !sees(found[i] as Point, found[j] as Point)) j--;
    corners.push(found[j] as Point);
    i = j;
  }
  // Cell centres, the last replaced by the target itself.
  const way = corners.map((c) => ({ x: c.x + 0.5, z: c.z + 0.5 }));
  way[way.length - 1] = { x: to.x, z: to.z };
  return way;
}

/** Where the ground kit puts `role`'s pieces on the map `search` opens (rendering/map/pieces.ts), nearest `from` first. */
export function piecesOn(search: string, role: KitRole, from: Point): Point[] {
  const built = playSample(`?${search}`);
  if ('problems' in built) throw new Error(`no sample for '${search}': ${built.problems.join('; ')}`);
  const layout = layGround(built.options.map, () => 1);
  return layout.byCell
    .flat()
    .filter((p) => p.role === role)
    .map((p) => ({ x: p.x, z: p.z }))
    .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
}

/** Breadth-first over the four neighbours: the cells from `start` to `goal`, or null. */
function breadthFirst(
  width: number,
  height: number,
  start: Point,
  goal: Point,
  open: (x: number, z: number) => boolean,
): Point[] | null {
  const prev = new Int32Array(width * height).fill(-2);
  const first = start.z * width + start.x;
  const last = goal.z * width + goal.x;
  prev[first] = -1;
  const queue = [first];
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q] as number;
    if (c === last) break;
    const x = c % width;
    const z = (c - x) / width;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= width || nz >= height || !open(nx, nz)) continue;
      const n = nz * width + nx;
      if (prev[n] !== -2) continue;
      prev[n] = c;
      queue.push(n);
    }
  }
  if (prev[last] === -2) return null;
  const way: Point[] = [];
  for (let c = last; c >= 0; c = prev[c] as number) way.unshift({ x: c % width, z: Math.floor(c / width) });
  return way;
}
