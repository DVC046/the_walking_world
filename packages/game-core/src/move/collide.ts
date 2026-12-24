// Circles on the cell grid (ADR 0014, docs/systems/simulation.md#movement): every body is a circle, every cliff and
// ruin a 1 m square. A move is cut into pieces shorter than half the body's radius; after each piece the circle is
// pushed out of the deepest blocked cell it overlaps, along the line from that cell's nearest point, so a move into a
// wall keeps its part along the wall (it slides). A piece that cannot be resolved is not taken: a body never ends a
// step inside a wall, and a gap narrower than its diameter (a corner-to-corner pair included) is never passed.
// Round obstacles (the colossus's standing feet) are walls too; a body one lands on is pushed out (`pushOut`).
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { blocks } from '@ww/worldgen';

/** The cells a body moves over: a `FLOOR` per cell, row by row from the south (worldgen's `WalkMap` fits it). */
export interface Grid {
  readonly width: number;
  readonly height: number;
  readonly cells: Uint8Array;
}

/** A moving circle's centre and velocity, in m and m/s. */
export interface Body {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

/** A round obstacle bodies slide round (a standing foot of the colossus), in m. */
export interface Circle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

const NO_CIRCLES: readonly Circle[] = [];

/** The most a body moves in one step, in m: half a cell (30 m/s), whatever its velocity or a knockback says. */
export const MAX_MOVE_PER_STEP = 0.5;
/** The longest piece of a move, in m; never more than half the body's radius either, so it cannot tunnel. */
const MAX_PIECE = 0.1;
/** How far past touching a push-out leaves the circle, so rounding never leaves it a hair inside. */
const SKIN = 1e-7;
/** Push-outs per piece: two walls of an inside corner need two; more means a wedge, and the piece is refused. */
const ITERATIONS = 4;

/** A cell that blocks, by its whole coordinates; everything off the map blocks. */
export function cellBlocks(grid: Grid, cx: number, cz: number): boolean {
  if (cx < 0 || cz < 0 || cx >= grid.width || cz >= grid.height) return true;
  return blocks(grid.cells[cz * grid.width + cx] as number);
}

interface Overlap {
  /** How far the circle reaches into the cell, in m (0: none). */
  depth: number;
  /** The way out, a unit vector from the cell's nearest point to the centre. */
  nx: number;
  nz: number;
  /** The centre lies in the cell: there is no way out to push along. */
  inside: boolean;
}

const scratch: Overlap = { depth: 0, nx: 0, nz: 0, inside: false };

/**
 * The deepest blocked cell or obstacle a circle overlaps: cells in a fixed order (south to north, west to east), then
 * the obstacles in theirs.
 */
function deepest(
  grid: Grid,
  x: number,
  z: number,
  r: number,
  circles: readonly Circle[] = NO_CIRCLES,
): Overlap {
  deepestCell(grid, x, z, r);
  if (scratch.inside) return scratch;
  for (const c of circles) {
    const dx = x - c.x;
    const dz = z - c.z;
    const reach = r + c.radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= reach * reach) continue;
    if (d2 === 0) {
      scratch.inside = true;
      scratch.depth = reach;
      return scratch;
    }
    const d = Math.sqrt(d2);
    if (reach - d > scratch.depth) {
      scratch.depth = reach - d;
      scratch.nx = dx / d;
      scratch.nz = dz / d;
    }
  }
  return scratch;
}

function deepestCell(grid: Grid, x: number, z: number, r: number): Overlap {
  scratch.depth = 0;
  scratch.inside = false;
  const r2 = r * r;
  const z1 = Math.floor(z + r);
  const x1 = Math.floor(x + r);
  for (let cz = Math.floor(z - r); cz <= z1; cz++) {
    for (let cx = Math.floor(x - r); cx <= x1; cx++) {
      if (!cellBlocks(grid, cx, cz)) continue;
      const px = x < cx ? cx : x > cx + 1 ? cx + 1 : x;
      const pz = z < cz ? cz : z > cz + 1 ? cz + 1 : z;
      const dx = x - px;
      const dz = z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r2) continue;
      if (d2 === 0) {
        scratch.inside = true;
        scratch.depth = r;
        return scratch;
      }
      const d = Math.sqrt(d2);
      if (r - d > scratch.depth) {
        scratch.depth = r - d;
        scratch.nx = dx / d;
        scratch.nz = dz / d;
      }
    }
  }
  return scratch;
}

/** Whether a circle overlaps a blocked cell (touching is not overlapping). */
export function overlapsBlocked(grid: Grid, x: number, z: number, r: number): boolean {
  return deepest(grid, x, z, r).depth > 0;
}

/**
 * Moves a body by its velocity for one step: at most `MAX_MOVE_PER_STEP`, sliding along blocked cells and round the
 * `circles` (pass none it already overlaps: `pushOut` takes it out of those). The part of its velocity into each wall
 * it met is taken away; a body wedged where it cannot go stops. Returns whether it met a wall.
 */
export function moveBody(
  grid: Grid,
  body: Body,
  radius: number,
  circles: readonly Circle[] = NO_CIRCLES,
): boolean {
  let dx = body.vx / STEPS_PER_SECOND;
  let dz = body.vz / STEPS_PER_SECOND;
  const len = Math.sqrt(dx * dx + dz * dz);
  if (len === 0) return false;
  if (len > MAX_MOVE_PER_STEP) {
    dx *= MAX_MOVE_PER_STEP / len;
    dz *= MAX_MOVE_PER_STEP / len;
  }
  const pieces = Math.ceil(Math.min(len, MAX_MOVE_PER_STEP) / Math.min(MAX_PIECE, radius / 2));
  const px = dx / pieces;
  const pz = dz / pieces;
  let met = false;
  for (let i = 0; i < pieces; i++) {
    let x = body.x + px;
    let z = body.z + pz;
    let resolved = false;
    for (let k = 0; k < ITERATIONS; k++) {
      const o = deepest(grid, x, z, radius, circles);
      if (o.depth === 0) {
        resolved = true;
        break;
      }
      if (o.inside) break;
      met = true;
      x += o.nx * (o.depth + SKIN);
      z += o.nz * (o.depth + SKIN);
      // The velocity loses its part into this wall (once per wall: it no longer points into it after).
      const vn = body.vx * o.nx + body.vz * o.nz;
      if (vn < 0) {
        body.vx -= o.nx * vn;
        body.vz -= o.nz * vn;
      }
    }
    if (!resolved && deepest(grid, x, z, radius, circles).depth > 0) {
      // Wedged (a corner-to-corner pair, a gap too narrow): the piece is not taken and the body stops here.
      body.vx = 0;
      body.vz = 0;
      return true;
    }
    body.x = x;
    body.z = z;
  }
  return met;
}

/** Whether a body overlaps a circle (touching is not overlapping). */
export function overlapsCircle(x: number, z: number, r: number, c: Circle): boolean {
  const dx = x - c.x;
  const dz = z - c.z;
  const reach = r + c.radius;
  return dx * dx + dz * dz < reach * reach;
}

/**
 * Takes a body out of the circle it overlaps most (a foot that landed on it): along the line from the circle’s centre,
 * at most `MAX_MOVE_PER_STEP` a step, sliding along the cells as a move does, so it never ends inside a wall; a body
 * pinned between the circle and a wall stays partly under it. Its velocity loses its part into the circle. Returns
 * whether it was pushed.
 */
export function pushOut(grid: Grid, body: Body, radius: number, circles: readonly Circle[]): boolean {
  let depth = 0;
  let nx = 0;
  let nz = 1;
  for (const c of circles) {
    const dx = body.x - c.x;
    const dz = body.z - c.z;
    const reach = radius + c.radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= reach * reach) continue;
    const d = Math.sqrt(d2);
    if (reach - d > depth) {
      depth = reach - d;
      // Dead centre: out to the north, a fixed way.
      nx = d > 0 ? dx / d : 0;
      nz = d > 0 ? dz / d : 1;
    }
  }
  if (depth === 0) return false;
  const push: Body = {
    x: body.x,
    z: body.z,
    vx: nx * (depth + SKIN) * STEPS_PER_SECOND,
    vz: nz * (depth + SKIN) * STEPS_PER_SECOND,
  };
  moveBody(grid, push, radius);
  body.x = push.x;
  body.z = push.z;
  const vn = body.vx * nx + body.vz * nz;
  if (vn < 0) {
    body.vx -= nx * vn;
    body.vz -= nz * vn;
  }
  return true;
}
