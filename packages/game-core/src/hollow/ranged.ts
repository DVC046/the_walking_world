// The ranged Hollow's parts of the step (docs/systems/hollow.md#the-step, card M3.A2): `keep_distance` (how hard a body
// goes in or backs off to stay between its `min` and `max`), the spit and the scream as the data gives them, and the
// scream's haste: on its strike step every body whose centre its ring reaches moves faster by its `speed` for `lasts`
// steps (the strongest haste under way wins; it never shortens one). Kinds and behaviours, never an id (ADR 0013).
import type { Attack, Behaviour, Enemy } from '@ww/shared/schemas';
import { inShape } from '../attack/shape';
import type { World } from '../world';
import { defOf, type HollowTable } from './table';

export type Spit = Extract<Attack, { kind: 'spit' }>;
export type Scream = Extract<Attack, { kind: 'scream' }>;
export type KeepDistance = Extract<Behaviour, { kind: 'keep_distance' }>;

/** A body keeping its distance eases in or out over this much of the gap to its band, in m. */
const EASE = 0.5;

export function keepOf(def: Enemy): KeepDistance | undefined {
  for (const b of def.behaviours) if (b.kind === 'keep_distance') return b;
  return undefined;
}

export function spitOf(def: Enemy): Spit | undefined {
  for (const a of def.attacks) if (a.kind === 'spit') return a;
  return undefined;
}

export function screamOf(def: Enemy): Scream | undefined {
  for (const a of def.attacks) if (a.kind === 'scream') return a;
  return undefined;
}

/**
 * How hard a body `reach` m from its goal pulls to stay within `keep`: toward it beyond `max`, away from it (the
 * caller turns the way round) nearer than `min`, not at all between; eased over the last `EASE` m.
 */
export function keepPull(reach: number, keep: KeepDistance): number {
  if (reach < keep.min) return Math.min(1, (keep.min - reach) / EASE);
  if (reach > keep.max) return Math.min(1, (reach - keep.max) / EASE);
  return 0;
}

/** Whether another body stands within `radius` m of body `i` (a scream has someone to hasten). */
export function kinWithin(t: HollowTable, i: number, radius: number): boolean {
  const x = t.x[i] ?? 0;
  const z = t.z[i] ?? 0;
  for (let j = 0; j < t.count; j++) {
    if (j === i || t.used[j] !== 1) continue;
    const dx = (t.x[j] ?? 0) - x;
    const dz = (t.z[j] ?? 0) - z;
    if (dx * dx + dz * dz <= radius * radius) return true;
  }
  return false;
}

/** The share of its speed body `i` moves at now: its haste while one runs, else 1. */
export function hasteOf(t: HollowTable, i: number, step: number): number {
  return step <= (t.hasteUntil[i] ?? -1) ? (t.haste[i] ?? 1) : 1;
}

/** The screams that strike this step hasten the bodies their ring reaches (before they steer). */
export function runScreams(world: World): void {
  const t = world.hollow.table;
  for (const a of world.attacks) {
    if (a.kind !== 'scream' || a.struck || a.strikeAt !== world.step) continue;
    if (a.owner < 0 || t.used[a.owner] !== 1) continue;
    const scream = screamOf(defOf(t, a.owner));
    if (!scream) continue;
    const until = world.step + scream.lasts;
    for (let j = 0; j < t.count; j++) {
      if (t.used[j] !== 1 || !inShape(a.shape, t.x[j] ?? 0, t.z[j] ?? 0)) continue;
      const running = world.step <= (t.hasteUntil[j] ?? -1);
      t.haste[j] = running ? Math.max(t.haste[j] ?? 1, scream.speed) : scream.speed;
      t.hasteUntil[j] = Math.max(t.hasteUntil[j] ?? -1, until);
    }
  }
}
