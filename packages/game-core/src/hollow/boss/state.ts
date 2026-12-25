// What a boss keeps beside the Hollow's table (docs/systems/boss.md): the phase it plays, when each kind of
// its attacks may start again, its weak points. One row per slot of the table; a row is made again when a new body
// takes the slot (its `serial` differs), so the table's `addHollow` needs to know nothing of bosses.
import type { Attack, Enemy } from '@ww/shared/schemas';
import type { Hasher } from '../../hash';
import { defOf, type HollowTable } from '../table';

/** The attack kinds a boss times apart (`ready`): one column each. */
export const BOSS_KINDS = ['bite', 'charge', 'spit', 'leap', 'ring', 'scream', 'maul'] as const;
/** The most weak points a phase opens (the schema's bound). */
export const MAX_WEAK_POINTS = 6;

export interface BossTable {
  readonly capacity: number;
  /** The serial of the body the row was made for; −1 for none. */
  readonly serial: Int32Array;
  /** The phase it plays: −1 its own attacks, else an index into its `phases`. */
  readonly phase: Int8Array;
  /** The first step each kind of attack (`BOSS_KINDS`) may start again; `capacity × BOSS_KINDS.length`. */
  readonly ready: Int32Array;
  /** The maul its weak points are open for (an attack id); −1 while they are shut. */
  readonly openFor: Int32Array;
  /** Each weak point's health left while open (0: broken or shut); `capacity × MAX_WEAK_POINTS`. */
  readonly weak: Float64Array;
  /** Its health when last seen: what it lost since wears the open weak points. */
  readonly seen: Float64Array;
}

export function createBossTable(capacity: number): BossTable {
  return {
    capacity,
    serial: new Int32Array(capacity).fill(-1),
    phase: new Int8Array(capacity).fill(-1),
    ready: new Int32Array(capacity * BOSS_KINDS.length),
    openFor: new Int32Array(capacity).fill(-1),
    weak: new Float64Array(capacity * MAX_WEAK_POINTS),
    seen: new Float64Array(capacity),
  };
}

/** Whether the body in slot `i` is a boss (a rank, never an id: ADR 0013). */
export function isBoss(t: HollowTable, i: number): boolean {
  return t.used[i] === 1 && defOf(t, i).rank === 'boss';
}

/** Makes the row of slot `i` for the body there when it was made for another. */
export function bossRow(b: BossTable, t: HollowTable, i: number): void {
  const serial = t.serial[i] ?? 0;
  if (b.serial[i] === serial) return;
  b.serial[i] = serial;
  b.phase[i] = -1;
  b.ready.fill(0, i * BOSS_KINDS.length, (i + 1) * BOSS_KINDS.length);
  b.openFor[i] = -1;
  b.weak.fill(0, i * MAX_WEAK_POINTS, (i + 1) * MAX_WEAK_POINTS);
  b.seen[i] = t.health[i] ?? 0;
}

/** The column of an attack kind in `ready`. */
export function kindColumn(kind: Attack['kind']): number {
  return BOSS_KINDS.indexOf(kind);
}

/** The attacks the body plays now: its phase's, else its own. */
export function attacksOf(def: Enemy, phase: number): readonly Attack[] {
  return (phase >= 0 ? def.phases?.[phase]?.attacks : undefined) ?? def.attacks;
}

/** Its part of the world's hash: the rows of the bosses in use, in slot order (none: nothing, so maps without one keep their hashes). */
export function hashBosses(h: Hasher, b: BossTable, t: HollowTable): void {
  for (let i = 0; i < t.count; i++) {
    if (!isBoss(t, i)) continue;
    h.int(i)
      .int(b.serial[i] ?? -1)
      .int(b.phase[i] ?? -1)
      .int(b.openFor[i] ?? -1)
      .f64(b.seen[i] ?? 0)
      .f64(t.taken[i] ?? 1);
    for (let k = 0; k < BOSS_KINDS.length; k++) h.int(b.ready[i * BOSS_KINDS.length + k] ?? 0);
    for (let k = 0; k < MAX_WEAK_POINTS; k++) h.f64(b.weak[i * MAX_WEAK_POINTS + k] ?? 0);
  }
}
