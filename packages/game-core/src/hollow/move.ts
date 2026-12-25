// The Hollow move (docs/systems/hollow.md#moving), in the movement system after the Wayfarer, in their table's order:
// each body by its velocity and any shove under way, slowed on drift, sliding along walls, round the colossus's
// standing feet and round the Wayfarer (a foot that landed on one, or the Wayfarer walking into one, pushes it out
// first). Then kin that still overlap are parted, half each, against the walls: bodies never end a step inside
// each other by more than the parting leaves. Last, an `outsideWakeOnly` body the Wake reached is put back on its edge.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { FLOOR } from '@ww/worldgen';
import type { Circle } from '../move/collide';
import { type Body, moveBody, overlapsCircle, pushOut } from '../move/collide';
import type { World } from '../world';
import { bucketRange, fillSpatialHash, rowFrom, rowTo } from './grid';
import { widestOf } from './table';

/** Partings per step: each takes most of what is left of an overlap. */
export const PARTINGS = 1;

const body: Body = { x: 0, z: 0, vx: 0, vz: 0 };
const obstacles: Circle[] = [];
const clear: Circle[] = [];
const wayfarer = { x: 0, z: 0, radius: 0 };
const range = { c0: 0, c1: 0, r0: 0, r1: 0 };

/** The share of its speed a body keeps on the floor under (x, z): its `drift` on ash drift, else all of it. */
export function floorSpeed(world: World, x: number, z: number, drift: number): number {
  const map = world.map;
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  if (cx < 0 || cz < 0 || cx >= map.width || cz >= map.height) return 1;
  return map.cells[cz * map.width + cx] === FLOOR.drift ? drift : 1;
}

export function moveHollow(world: World, feet: readonly Circle[]): void {
  const t = world.hollow.table;
  if (t.alive === 0) return;
  wayfarer.x = world.wayfarer.x;
  wayfarer.z = world.wayfarer.z;
  wayfarer.radius = world.wayfarerDef.radius;
  obstacles.length = 0;
  for (const f of feet) obstacles.push(f);
  if (world.wayfarer.health > 0) obstacles.push(wayfarer);

  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) continue;
    const r = t.radius[i] ?? 0;
    body.x = t.x[i] ?? 0;
    body.z = t.z[i] ?? 0;
    body.vx = 0;
    body.vz = 0;
    // A body nothing shoves (mass 1, the Maw) is not pushed by the Wayfarer either: a Wayfarer standing on it never
    // pins it to a wall.
    pushOut(world.map, body, r, (t.mass[i] ?? 0) >= 1 ? feet : obstacles);
    clear.length = 0;
    for (const c of obstacles) if (!overlapsCircle(body.x, body.z, r, c)) clear.push(c);
    const knock = (t.knockSteps[i] ?? 0) > 0;
    const share = floorSpeed(world, body.x, body.z, t.defs[t.kind[i] ?? 0]?.drift ?? 1);
    body.vx = ((t.vx[i] ?? 0) + (knock ? (t.kx[i] ?? 0) : 0)) * share;
    body.vz = ((t.vz[i] ?? 0) + (knock ? (t.kz[i] ?? 0) : 0)) * share;
    moveBody(world.map, body, r, clear);
    t.x[i] = body.x;
    t.z[i] = body.z;
    if (knock) {
      t.knockSteps[i] = (t.knockSteps[i] ?? 1) - 1;
      if (t.knockSteps[i] === 0) {
        t.kx[i] = 0;
        t.kz[i] = 0;
      }
    }
  }
  partKin(world);
  keepOutOfWake(world);
}

/** Bodies that never enter the Wake and stand in it (the colossus walked on, a shove, kin) go out to its edge, along the walls. */
function keepOutOfWake(world: World): void {
  const t = world.hollow.table;
  const c = world.colossus;
  const radius = world.colossusDef.wake.radius;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1 || !t.defs[t.kind[i] ?? 0]?.targets.outsideWakeOnly) continue;
    const dx = (t.x[i] ?? 0) - c.x;
    const dz = (t.z[i] ?? 0) - c.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    const d = Math.sqrt(d2);
    const out = radius - d + 1e-9;
    body.x = t.x[i] ?? 0;
    body.z = t.z[i] ?? 0;
    body.vx = (d > 1e-9 ? dx / d : 1) * out * STEPS_PER_SECOND;
    body.vz = (d > 1e-9 ? dz / d : 0) * out * STEPS_PER_SECOND;
    moveBody(world.map, body, t.radius[i] ?? 0);
    t.x[i] = body.x;
    t.z[i] = body.z;
  }
}

let pushX = new Float64Array(0);
let pushZ = new Float64Array(0);

/**
 * Parts kin that overlap: each pair moves apart half the overlap each; a body's pushes are summed and taken in one
 * move along the walls. A few passes, until none overlaps.
 */
function partKin(world: World): void {
  const state = world.hollow;
  const t = state.table;
  const g = state.hash;
  const widest = widestOf(t);
  if (pushX.length < t.capacity) {
    pushX = new Float64Array(t.capacity);
    pushZ = new Float64Array(t.capacity);
  }
  for (let pass = 0; pass < PARTINGS; pass++) {
    fillSpatialHash(g, t);
    pushX.fill(0, 0, t.count);
    pushZ.fill(0, 0, t.count);
    let moved = false;
    for (let i = 0; i < t.count; i++) {
      if (t.used[i] !== 1) continue;
      const ri = t.radius[i] ?? 0;
      const x = t.x[i] ?? 0;
      const z = t.z[i] ?? 0;
      bucketRange(g, x, z, ri + widest, range);
      for (let row = range.r0; row <= range.r1; row++)
        for (let col = rowFrom(g, row, range), last = rowTo(g, row, range); col <= last; col++)
          for (let j = g.head[row * g.cols + col] ?? -1; j >= 0; j = g.next[j] ?? -1) {
            if (j <= i) continue;
            const dx = (t.x[j] ?? 0) - x;
            const dz = (t.z[j] ?? 0) - z;
            const limit = ri + (t.radius[j] ?? 0);
            const d2 = dx * dx + dz * dz;
            if (d2 >= limit * limit) continue;
            const d = Math.sqrt(d2);
            const nx = d > 1e-9 ? dx / d : 1;
            const nz = d > 1e-9 ? dz / d : 0;
            const half = (limit - d) / 2 + 1e-6;
            pushX[i] = (pushX[i] ?? 0) - nx * half;
            pushZ[i] = (pushZ[i] ?? 0) - nz * half;
            pushX[j] = (pushX[j] ?? 0) + nx * half;
            pushZ[j] = (pushZ[j] ?? 0) + nz * half;
            moved = true;
          }
    }
    if (!moved) break;
    for (let i = 0; i < t.count; i++) {
      const px = pushX[i] ?? 0;
      const pz = pushZ[i] ?? 0;
      if (px === 0 && pz === 0) continue;
      body.x = t.x[i] ?? 0;
      body.z = t.z[i] ?? 0;
      body.vx = px * STEPS_PER_SECOND;
      body.vz = pz * STEPS_PER_SECOND;
      moveBody(world.map, body, t.radius[i] ?? 0);
      t.x[i] = body.x;
      t.z[i] = body.z;
    }
  }
}
