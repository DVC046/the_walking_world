// The Hollow's table (docs/systems/hollow.md#the-table): every body in typed arrays, one slot each, index for index.
// A slot keeps its index while its body lives (attacks name their owner by it, the weapon its target); a body that
// falls frees its slot and the next spawn takes the lowest free one, so the table never moves a body. `count` is one
// past the highest slot in use: the weapon and the skills read the columns up to it and skip a dead slot (health 0).
import { type Enemy, STEPS_PER_SECOND } from '@ww/shared/schemas';
import { KNOCKBACK_STEPS } from '../damage';
import type { Hasher } from '../hash';
import type { SkillTargets } from '../wayfarer/skills/targets';

/** What a body goes for this step (`hollow/behave.ts`): nothing (a guard's growl), the Wayfarer, the colossus, its post. */
export const AIM = { none: 0, wayfarer: 1, colossus: 2, post: 3 } as const;
/**
 * How its attack under way moves it: a bite lunges, a charge runs its line, a leap flies to where it lands; a spit, a
 * scream, a boss's maul and ring stand.
 */
export const MOTION = { bite: 0, charge: 1, leap: 2, spit: 3, scream: 4, maul: 5, ring: 6 } as const;
/** `sees` before a body has looked. */
export const LOOK_AGAIN = 2;

export interface HollowTable extends SkillTargets {
  /** The kinds of the map: the encounter's enemies, in the order its groups first name them. */
  readonly defs: readonly Enemy[];
  /** Slots there are (the encounter's cap; 0 without one). */
  readonly capacity: number;
  /** One past the highest slot in use. */
  count: number;
  /** Bodies alive. */
  alive: number;
  /** Bodies spawned so far: each body's `serial`. */
  spawned: number;
  /** 1 for a slot in use. */
  readonly used: Uint8Array;
  /** Its kind, an index into `defs`. */
  readonly kind: Uint8Array;
  /** Which body this is, counted from 0 over the map (a reused slot gets a new one). */
  readonly serial: Int32Array;
  readonly x: Float64Array;
  readonly z: Float64Array;
  /** Its velocity, in m/s (the movement system moves it). */
  readonly vx: Float64Array;
  readonly vz: Float64Array;
  /** The way it faces, radians from north toward east. */
  readonly facing: Float64Array;
  readonly radius: Float64Array;
  readonly health: Float64Array;
  readonly armour: Float64Array;
  /** The share of a blow it takes: 1, more while a boss's weak points are open (`boss/weak.ts`). */
  readonly taken: Float64Array;
  readonly mass: Float64Array;
  readonly priority: Float64Array;
  /** What it goes for (`AIM`). */
  readonly aim: Uint8Array;
  /** Whether it saw its goal straight ahead when it last looked (1), or not (0); `LOOK_AGAIN` before the first look. */
  readonly sees: Uint8Array;
  /** Its attack under way (an attack id), −1 for none. */
  readonly attack: Int32Array;
  /** The last step of a stun (−1: none): it stands and starts nothing (Groundbreaker). */
  readonly stunUntil: Int32Array;
  /** How its attack under way moves it (`MOTION`). */
  readonly motion: Uint8Array;
  /** The first step it may charge or leap again (they rest apart from the bites). */
  readonly nextSpecial: Int32Array;
  /** Its post: where it spawned (a site's guard: at the site's post). A guard keeps it; `outsideWakeOnly` withdraws to it. */
  readonly postX: Float64Array;
  readonly postZ: Float64Array;
  /** The step a guard was roused (it growls, then hunts); −1 while it keeps its post or withdraws to it. */
  readonly rousedAt: Int32Array;
  /** A scream's haste (`hollow/ranged.ts`): the share of its speed it moves at, through `hasteUntil` (−1: none). */
  readonly haste: Float64Array;
  readonly hasteUntil: Int32Array;
  /** A shove under way: its velocity in m/s and the steps it still runs. */
  readonly kx: Float64Array;
  readonly kz: Float64Array;
  readonly knockSteps: Uint8Array;
}

/** A table of `capacity` slots for these kinds. */
export function createHollowTable(defs: readonly Enemy[], capacity: number): HollowTable {
  const f64 = () => new Float64Array(capacity);
  const table: HollowTable = {
    defs,
    capacity,
    count: 0,
    alive: 0,
    spawned: 0,
    used: new Uint8Array(capacity),
    kind: new Uint8Array(capacity),
    serial: new Int32Array(capacity),
    x: f64(),
    z: f64(),
    vx: f64(),
    vz: f64(),
    facing: f64(),
    radius: f64(),
    health: f64(),
    armour: f64(),
    taken: new Float64Array(capacity).fill(1),
    mass: f64(),
    priority: f64(),
    aim: new Uint8Array(capacity),
    sees: new Uint8Array(capacity),
    attack: new Int32Array(capacity).fill(-1),
    stunUntil: new Int32Array(capacity).fill(-1),
    motion: new Uint8Array(capacity),
    nextSpecial: new Int32Array(capacity),
    postX: f64(),
    postZ: f64(),
    rousedAt: new Int32Array(capacity).fill(-1),
    haste: new Float64Array(capacity).fill(1),
    hasteUntil: new Int32Array(capacity).fill(-1),
    kx: f64(),
    kz: f64(),
    knockSteps: new Uint8Array(capacity),
    shove(index: number, dx: number, dz: number) {
      if (index < 0 || index >= table.count || table.used[index] === 0) return;
      table.kx[index] = (dx / KNOCKBACK_STEPS) * STEPS_PER_SECOND;
      table.kz[index] = (dz / KNOCKBACK_STEPS) * STEPS_PER_SECOND;
      table.knockSteps[index] = KNOCKBACK_STEPS;
    },
  };
  return table;
}

/** The def of the body in slot `i`. */
export function defOf(table: HollowTable, i: number): Enemy {
  return table.defs[table.kind[i] ?? 0] as Enemy;
}

/** The widest body the kinds have, in m (how far round a body its kin can reach it). */
export function widestOf(table: HollowTable): number {
  let r = 0;
  for (const d of table.defs) if (d.radius > r) r = d.radius;
  return r;
}

/** Puts a body of kind `kind` at (x, z) facing `facing` in the lowest free slot; −1 when the table is full. */
export function addHollow(table: HollowTable, kind: number, x: number, z: number, facing: number): number {
  let i = 0;
  while (i < table.capacity && table.used[i] === 1) i++;
  if (i >= table.capacity) return -1;
  const def = table.defs[kind];
  if (def === undefined) throw new RangeError(`addHollow: no kind ${kind}`);
  table.used[i] = 1;
  table.kind[i] = kind;
  table.serial[i] = table.spawned++;
  table.x[i] = x;
  table.z[i] = z;
  table.vx[i] = 0;
  table.vz[i] = 0;
  table.facing[i] = facing;
  table.radius[i] = def.radius;
  table.health[i] = def.health;
  table.armour[i] = 0;
  table.taken[i] = 1;
  table.mass[i] = def.mass;
  table.priority[i] = def.rank === 'common' ? 0 : 1;
  table.aim[i] = 0;
  table.sees[i] = LOOK_AGAIN;
  table.attack[i] = -1;
  table.stunUntil[i] = -1;
  table.motion[i] = 0;
  table.nextSpecial[i] = 0;
  table.postX[i] = x;
  table.postZ[i] = z;
  table.rousedAt[i] = -1;
  table.haste[i] = 1;
  table.hasteUntil[i] = -1;
  table.kx[i] = 0;
  table.kz[i] = 0;
  table.knockSteps[i] = 0;
  table.alive++;
  if (i >= table.count) table.count = i + 1;
  return i;
}

/** Frees slot `i` (its body fell); `count` shrinks past the free slots at its end. */
export function removeHollow(table: HollowTable, i: number): void {
  if (table.used[i] !== 1) return;
  table.used[i] = 0;
  table.health[i] = 0;
  table.vx[i] = 0;
  table.vz[i] = 0;
  table.attack[i] = -1;
  table.knockSteps[i] = 0;
  table.alive--;
  while (table.count > 0 && table.used[table.count - 1] === 0) table.count--;
}

/** Its part of the world's hash: the slots in use, in order (the defs are content, fixed for the run). */
export function hashHollow(h: Hasher, table: HollowTable): void {
  h.int(table.count).int(table.alive).int(table.spawned);
  for (let i = 0; i < table.count; i++) {
    if (table.used[i] !== 1) {
      h.u32(0);
      continue;
    }
    h.u32(1)
      .u32(table.kind[i] ?? 0)
      .int(table.serial[i] ?? 0);
    h.f64(table.x[i] ?? 0)
      .f64(table.z[i] ?? 0)
      .f64(table.vx[i] ?? 0)
      .f64(table.vz[i] ?? 0);
    h.f64(table.facing[i] ?? 0)
      .f64(table.health[i] ?? 0)
      .f64(table.armour[i] ?? 0);
    h.u32(table.aim[i] ?? 0)
      .u32(table.sees[i] ?? 0)
      .int(table.attack[i] ?? 0)
      .int(table.stunUntil[i] ?? 0)
      .u32(table.motion[i] ?? 0)
      .int(table.nextSpecial[i] ?? 0);
    h.f64(table.postX[i] ?? 0)
      .f64(table.postZ[i] ?? 0)
      .int(table.rousedAt[i] ?? 0);
    h.f64(table.haste[i] ?? 1).int(table.hasteUntil[i] ?? -1);
    h.f64(table.kx[i] ?? 0)
      .f64(table.kz[i] ?? 0)
      .u32(table.knockSteps[i] ?? 0);
  }
}
