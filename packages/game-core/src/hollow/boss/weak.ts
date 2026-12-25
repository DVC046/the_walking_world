// A boss's weak points (docs/systems/boss.md, docs/game/08-enemies.md#the-ashen-maw): in a phase that has
// them, each maul opens them for its warning (the rear). While open the boss takes `WEAK_TAKEN` × every blow, and what
// it loses wears the first weak point still whole; one broken interrupts the maul, stuns the boss for `WEAK_STUN`
// steps and shuts them all. The strike, or a maul cancelled another way (Groundbreaker), shuts them too.
import type { Enemy } from '@ww/shared/schemas';
import { cancelAttack, findAttack } from '../../attack/system';
import { emit, type World } from '../../world';
import { defOf, type HollowTable } from '../table';
import { type BossTable, MAX_WEAK_POINTS } from './state';

/** The share of a blow a boss takes while its weak points are open. */
export const WEAK_TAKEN = 1.5;
/** Steps a boss stands stunned when a weak point breaks (Groundbreaker's own stun is the data's). */
export const WEAK_STUN = 120;

/** Opens the weak points of body `i`'s phase, if it has any, for the maul `attackId`: `weak_point_opened`. */
export function openWeakPoints(world: World, i: number, def: Enemy, attackId: number): void {
  const t = world.hollow.table;
  const b = world.hollow.boss;
  const points = def.phases?.[b.phase[i] ?? -1]?.weakPoints;
  if (!points) return;
  const count = Math.min(points.count, MAX_WEAK_POINTS);
  b.openFor[i] = attackId;
  for (let k = 0; k < MAX_WEAK_POINTS; k++) b.weak[i * MAX_WEAK_POINTS + k] = k < count ? points.health : 0;
  b.seen[i] = t.health[i] ?? 0;
  t.taken[i] = WEAK_TAKEN;
  emit(world, 'weak_point_opened', t.x[i] ?? 0, t.z[i] ?? 0, { subject: i, amount: count, ref: def.id });
}

function shut(b: BossTable, t: HollowTable, i: number): void {
  b.openFor[i] = -1;
  b.weak.fill(0, i * MAX_WEAK_POINTS, (i + 1) * MAX_WEAK_POINTS);
  t.taken[i] = 1;
}

/**
 * What body `i` lost since it was last seen wears its open weak points; one broken (`weak_point_broken`, `amount` its
 * index) cancels the maul and stuns it. Shuts them when the maul struck or was cancelled.
 */
export function wearWeakPoints(world: World, i: number, def: Enemy): void {
  const t = world.hollow.table;
  const b = world.hollow.boss;
  const id = b.openFor[i] ?? -1;
  if (id < 0) return;
  const maul = findAttack(world, id);
  if (!maul || maul.struck) {
    shut(b, t, i);
    return;
  }
  let lost = (b.seen[i] ?? 0) - (t.health[i] ?? 0);
  for (let k = 0; k < MAX_WEAK_POINTS && lost > 0; k++) {
    const at = i * MAX_WEAK_POINTS + k;
    const left = b.weak[at] ?? 0;
    if (!(left > 0)) continue;
    const took = Math.min(left, lost);
    b.weak[at] = left - took;
    lost -= took;
    if (left - took > 0) continue;
    emit(world, 'weak_point_broken', t.x[i] ?? 0, t.z[i] ?? 0, { subject: i, amount: k, ref: def.id });
    cancelAttack(world, id);
    t.attack[i] = -1;
    t.stunUntil[i] = Math.max(t.stunUntil[i] ?? -1, world.step + WEAK_STUN - 1);
    shut(b, t, i);
    return;
  }
}

/** The weak points of body `i` while open: each one's health left (0: broken); empty while shut. */
export function weakPointsOf(world: World, i: number): number[] {
  const b = world.hollow.boss;
  if ((b.openFor[i] ?? -1) < 0) return [];
  const points = defOf(world.hollow.table, i).phases?.[b.phase[i] ?? -1]?.weakPoints;
  const count = Math.min(points?.count ?? 0, MAX_WEAK_POINTS);
  return Array.from(b.weak.subarray(i * MAX_WEAK_POINTS, i * MAX_WEAK_POINTS + count));
}
