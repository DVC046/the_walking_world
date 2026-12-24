// Guards and the Wake's edge (docs/systems/hollow.md#guards, docs/game/08-enemies.md#behaviours): a body with a
// `guard` behaviour keeps its post until the Wayfarer comes within the guard's radius of it or hurts it; roused, it
// growls (`hollow_roused`, the cue) and hunts. An `outsideWakeOnly` body never enters the Wake: when the Wayfarer is
// inside it (or down) it gives up and withdraws to its post, and its way is turned along the Wake's edge. Rules read
// behaviours and targets from the data, never an id (ADR 0013).

import type { Behaviour, Enemy } from '@ww/shared/schemas';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { wakeBand } from '../colossus/wake';
import { emit, type World } from '../world';
import { AIM, type HollowTable } from './table';

/** A roused guard growls this many steps, standing, before it hunts: the warning that it comes (07-fairness.md). */
export const ROUSE_STEPS = 30;

type Guard = Extract<Behaviour, { kind: 'guard' }>;

/** The body's `guard` behaviour, if its data has one. */
export function guardOf(def: Enemy): Guard | undefined {
  for (const b of def.behaviours) if (b.kind === 'guard') return b;
  return undefined;
}

/**
 * What a guard or an `outsideWakeOnly` body goes for when its post decides: `AIM.post` (it keeps it, or withdraws to
 * it), `AIM.none` (it growls), or `undefined` when it hunts by its targets like any body. Rouses a guard (emitting
 * `hollow_roused` at it) and lets it go again when the Wayfarer may not be its aim.
 */
export function postAim(world: World, t: HollowTable, i: number, def: Enemy): number | undefined {
  const guard = guardOf(def);
  const outside = def.targets.outsideWakeOnly;
  if (!guard && !outside) return undefined;
  const w = world.wayfarer;
  if (w.health <= 0 || (outside && wakeBand(world) === 'wake')) {
    t.rousedAt[i] = -1;
    return AIM.post;
  }
  if (!guard) return undefined;
  let roused = t.rousedAt[i] ?? -1;
  if (roused < 0) {
    const dx = w.x - (t.postX[i] ?? 0);
    const dz = w.z - (t.postZ[i] ?? 0);
    const near = dx * dx + dz * dz <= guard.radius * guard.radius;
    const hurt = (t.health[i] ?? 0) < def.health;
    if (!near && !hurt) return AIM.post;
    roused = world.step;
    t.rousedAt[i] = roused;
    emit(world, 'hollow_roused', t.x[i] ?? 0, t.z[i] ?? 0, { subject: i, ref: def.id });
  }
  return world.step < roused + ROUSE_STEPS ? AIM.none : undefined;
}

/**
 * Turns the velocity of body `i` along the Wake's edge: from outside, the part that would carry it in is taken away
 * (it slides round); from inside (the Wake walked over it), it goes straight out at its speed.
 */
export function steerOutOfWake(world: World, t: HollowTable, i: number, speed: number): void {
  const c = world.colossus;
  const radius = world.colossusDef.wake.radius;
  const x = t.x[i] ?? 0;
  const z = t.z[i] ?? 0;
  const dx = x - c.x;
  const dz = z - c.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const nx = d > 1e-9 ? dx / d : 1;
  const nz = d > 1e-9 ? dz / d : 0;
  let vx = t.vx[i] ?? 0;
  let vz = t.vz[i] ?? 0;
  if (d < radius) {
    t.vx[i] = nx * speed;
    t.vz[i] = nz * speed;
    return;
  }
  const ex = x + vx / STEPS_PER_SECOND - c.x;
  const ez = z + vz / STEPS_PER_SECOND - c.z;
  if (ex * ex + ez * ez >= radius * radius) return;
  const inward = vx * nx + vz * nz;
  if (inward >= 0) return;
  vx -= inward * nx;
  vz -= inward * nz;
  t.vx[i] = vx;
  t.vz[i] = vz;
}
