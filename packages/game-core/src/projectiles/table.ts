// The projectiles' table (docs/systems/combat.md#projectiles): every spit in typed arrays, one slot each, from its
// warning's start (held in its owner's mouth) to where it lands or is stopped. A slot carries the attack it lands as:
// the attack system strikes the landing circle; the projectile only decides whether it gets there.
import type { Hasher } from '../hash';

export interface ProjectileTable {
  /** Slots there are (the Hollow's: a body has at most one spit under way). */
  readonly capacity: number;
  /** One past the highest slot in use. */
  count: number;
  /** Slots in use. */
  live: number;
  /** 1 for a slot in use. */
  readonly used: Uint8Array;
  /** The attack it lands as (an attack id). */
  readonly attack: Int32Array;
  /** The Hollow that spat it (its slot in their table). */
  readonly owner: Int32Array;
  /** Where it leaves from (its owner's place at the launch) and where it lands (the landing circle's middle). */
  readonly fromX: Float64Array;
  readonly fromZ: Float64Array;
  readonly toX: Float64Array;
  readonly toZ: Float64Array;
  /** The step it leaves its owner and the step it lands (its attack's strike). */
  readonly launchAt: Int32Array;
  readonly landAt: Int32Array;
  /** Where it is now: in its owner's mouth before the launch, then on its line. */
  readonly x: Float64Array;
  readonly z: Float64Array;
  /** Its own radius, in m (the spit's `projectile`): a swing reaching this near it cuts it. */
  readonly radius: Float64Array;
}

/** A table of `capacity` slots. */
export function createProjectiles(capacity: number): ProjectileTable {
  const f64 = () => new Float64Array(capacity);
  return {
    capacity,
    count: 0,
    live: 0,
    used: new Uint8Array(capacity),
    attack: new Int32Array(capacity).fill(-1),
    owner: new Int32Array(capacity).fill(-1),
    fromX: f64(),
    fromZ: f64(),
    toX: f64(),
    toZ: f64(),
    launchAt: new Int32Array(capacity),
    landAt: new Int32Array(capacity),
    x: f64(),
    z: f64(),
    radius: f64(),
  };
}

/** What a new projectile needs: its attack, its owner, where it starts and lands, when it leaves and lands, its size. */
export interface NewProjectile {
  readonly attack: number;
  readonly owner: number;
  readonly x: number;
  readonly z: number;
  readonly toX: number;
  readonly toZ: number;
  readonly launchAt: number;
  readonly landAt: number;
  readonly radius: number;
}

/** Puts a projectile in the lowest free slot; −1 when the table is full. */
export function addProjectile(t: ProjectileTable, p: NewProjectile): number {
  let i = 0;
  while (i < t.capacity && t.used[i] === 1) i++;
  if (i >= t.capacity) return -1;
  t.used[i] = 1;
  t.attack[i] = p.attack;
  t.owner[i] = p.owner;
  t.fromX[i] = p.x;
  t.fromZ[i] = p.z;
  t.toX[i] = p.toX;
  t.toZ[i] = p.toZ;
  t.launchAt[i] = p.launchAt;
  t.landAt[i] = p.landAt;
  t.x[i] = p.x;
  t.z[i] = p.z;
  t.radius[i] = p.radius;
  t.live++;
  if (i >= t.count) t.count = i + 1;
  return i;
}

/** Frees slot `i`; `count` shrinks past the free slots at its end. */
export function removeProjectile(t: ProjectileTable, i: number): void {
  if (t.used[i] !== 1) return;
  t.used[i] = 0;
  t.attack[i] = -1;
  t.owner[i] = -1;
  t.live--;
  while (t.count > 0 && t.used[t.count - 1] === 0) t.count--;
}

/** Whether slot `i` holds a projectile that has left its owner (from `launchAt` on). */
export function inFlight(t: ProjectileTable, i: number, step: number): boolean {
  return t.used[i] === 1 && step >= (t.launchAt[i] ?? 0);
}

/** Its part of the world's hash: the slots in use, in order. */
export function hashProjectiles(h: Hasher, t: ProjectileTable): void {
  h.int(t.count).int(t.live);
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) {
      h.u32(0);
      continue;
    }
    h.u32(1)
      .int(t.attack[i] ?? 0)
      .int(t.owner[i] ?? 0);
    h.f64(t.fromX[i] ?? 0)
      .f64(t.fromZ[i] ?? 0)
      .f64(t.toX[i] ?? 0)
      .f64(t.toZ[i] ?? 0);
    h.int(t.launchAt[i] ?? 0)
      .int(t.landAt[i] ?? 0)
      .f64(t.x[i] ?? 0)
      .f64(t.z[i] ?? 0)
      .f64(t.radius[i] ?? 0);
  }
}
