// The weapon swings by itself (docs/game/03-wayfarer.md#the-weapon, docs/systems/combat.md#the-weapon). Its numbers
// come from the data (`weapons/*.json`, the `arc` attack); the targets are a view of the Hollow's table, so this file
// knows nothing of how the Hollow are kept. Targeting: the nearest Hollow in range (ties by index) stays chosen until
// it falls or leaves range; every `every` steps, while one is chosen, the arc swings toward it and hits up to
// `maxTargets` bodies it reaches (the chosen one first, then the nearest), each through the damage path. A swing is
// critical with the data's chance, drawn from the world's `crit` stream; the facing turns to the target while the
// stick is idle. Moving does not stop the swing.
import { datan2 } from '@ww/shared';
import type { Weapon } from '@ww/shared/schemas';
import { cone, inShape, type Shape } from '../attack/shape';
import { type Health, hitTarget } from '../damage';
import type { Hasher } from '../hash';
import type { InputFrame } from '../input';
import { wayfarerBlowTaken } from '../stats';
import { emit, stream, type World } from '../world';

/** The Hollow as the weapon sees them: their table's columns, index for index (dead ones have no health left). */
export interface WeaponTargets {
  readonly count: number;
  readonly x: ArrayLike<number>;
  readonly z: ArrayLike<number>;
  /** Body radius, in m. */
  readonly radius: ArrayLike<number>;
  /** Written by the hits; at 0 the body is skipped (the Hollow's system removes it). */
  readonly health: { [index: number]: number };
  /** A share 0–0.8 per body; none when left out. */
  readonly armour?: ArrayLike<number>;
  /** The share of a blow each body takes (a boss's open weak points); 1 when left out. */
  readonly taken?: ArrayLike<number>;
  /** Above 0 for an elite or a boss (they win the mark's ties, `elite_damage` hits them harder); 0 when left out. */
  readonly priority?: ArrayLike<number>;
}

export interface WeaponState {
  /** The content's weapon with the effects held folded in (`stats.ts`). */
  def: Weapon;
  /** Steps before it may swing again; 0 is ready (it swings on the first step a target is chosen). */
  cooldown: number;
  /** The chosen target's index in the table; −1 for none. */
  target: number;
  /** Swings so far. */
  swings: number;
}

/** The ready weapon of the world's Wayfarer. Throws when the content lacks it. */
export function createWeaponState(world: Pick<World, 'wayfarerDef' | 'content'>): WeaponState {
  const id = world.wayfarerDef.weapon;
  const def = Object.hasOwn(world.content.weapons, id) ? world.content.weapons[id] : undefined;
  if (def === undefined) throw new RangeError(`createWeaponState: no weapon "${id}" in the content`);
  return { def, cooldown: 0, target: -1, swings: 0 };
}

/** Its part of the world's hash (the def follows from the content and the effects held, which are hashed). */
export function hashWeapon(h: Hasher, state: WeaponState): void {
  h.int(state.cooldown).int(state.target).int(state.swings);
}

/** How far a body's edge is from the Wayfarer's edge, in m (negative when they overlap). */
function gap(world: World, targets: WeaponTargets, i: number): number {
  const w = world.wayfarer;
  const dx = (targets.x[i] ?? 0) - w.x;
  const dz = (targets.z[i] ?? 0) - w.z;
  return Math.sqrt(dx * dx + dz * dz) - world.wayfarerDef.radius - (targets.radius[i] ?? 0);
}

function alive(targets: WeaponTargets, i: number): boolean {
  return (targets.health[i] ?? 0) > 0;
}

/** Whether body `i` is standing and within `range` m of the Wayfarer's edge. */
export function inRange(world: World, targets: WeaponTargets, i: number, range: number): boolean {
  return alive(targets, i) && gap(world, targets, i) <= range;
}

/** The target to keep or take: the current one while it stands in range, else the nearest in range (ties by index). */
export function chooseTarget(world: World, targets: WeaponTargets, current: number, range: number): number {
  if (current >= 0 && current < targets.count && inRange(world, targets, current, range)) return current;
  let best = -1;
  let bestGap = Number.POSITIVE_INFINITY;
  for (let i = 0; i < targets.count; i++) {
    if (!alive(targets, i)) continue;
    const g = gap(world, targets, i);
    if (g <= range && g < bestGap) {
      best = i;
      bestGap = g;
    }
  }
  return best;
}

/** The arc a swing toward body `target` covers: from the Wayfarer's centre, its radius plus the range. */
export function swingShape(
  world: World,
  targets: WeaponTargets,
  target: number,
  range: number,
  arc: number,
): Shape {
  const w = world.wayfarer;
  return cone(
    w.x,
    w.z,
    targets.x[target] ?? w.x,
    targets.z[target] ?? w.z,
    world.wayfarerDef.radius + range,
    arc,
  );
}

/**
 * The bodies a swing in `shape` hits: the chosen target first, then the others any part of which the arc reaches,
 * nearest first (ties by index), at most `max`.
 */
export function swingHits(
  world: World,
  targets: WeaponTargets,
  target: number,
  shape: Shape,
  max: number,
): number[] {
  const others: number[] = [];
  for (let i = 0; i < targets.count; i++) {
    if (i === target || !alive(targets, i)) continue;
    if (inShape(shape, targets.x[i] ?? 0, targets.z[i] ?? 0, targets.radius[i] ?? 0)) others.push(i);
  }
  const gaps = new Map(others.map((i) => [i, gap(world, targets, i)] as const));
  others.sort((a, b) => (gaps.get(a) ?? 0) - (gaps.get(b) ?? 0) || a - b);
  return [target, ...others].slice(0, Math.max(max, 0));
}

const scratch: Health = { health: 0 };

/**
 * The weapon's part of a step: count the rest down, choose the target, turn to it while the stick is idle, and swing
 * when ready (`swung` at the Wayfarer: the arc's shape, the hits as `subject`, the blow before armour as `amount`, the
 * weapon's id; a `hit` per body). A Wayfarer that is down does nothing. Returns the bodies hit this step.
 */
export function runWeapon(
  world: World,
  frame: InputFrame,
  state: WeaponState,
  targets: WeaponTargets,
): number[] {
  if (state.cooldown > 0) state.cooldown--;
  const w = world.wayfarer;
  const attack = state.def.attack;
  // A shot is a projectile, its own primitive after the MVP.
  if (w.health <= 0 || attack.kind !== 'arc') {
    state.target = -1;
    return [];
  }
  state.target = chooseTarget(world, targets, state.target, attack.range);
  if (state.target < 0) return [];
  const tx = targets.x[state.target] ?? w.x;
  const tz = targets.z[state.target] ?? w.z;
  const idle = frame.x === 0 && frame.y === 0 && frame.ax === 0 && frame.ay === 0;
  if (idle && (tx !== w.x || tz !== w.z)) w.facing = datan2(tx - w.x, tz - w.z);
  if (state.cooldown > 0) return [];

  const shape = swingShape(world, targets, state.target, attack.range, attack.arc);
  const hits = swingHits(world, targets, state.target, shape, attack.maxTargets);
  const crit = stream(world, 'crit').chance(state.def.critChance);
  const blow = attack.damage * (crit ? state.def.critMul : 1);
  state.cooldown = attack.every;
  state.swings++;
  emit(world, 'swung', w.x, w.z, { subject: hits.length, amount: blow, ref: state.def.id, shape });
  for (const i of hits) {
    scratch.health = targets.health[i] ?? 0;
    const armour = targets.armour?.[i];
    hitTarget(world, scratch, i, targets.x[i] ?? 0, targets.z[i] ?? 0, blow, {
      ref: state.def.id,
      ...(armour === undefined ? {} : { armour }),
      taken: wayfarerBlowTaken(world, targets, i),
    });
    targets.health[i] = scratch.health;
  }
  if (!alive(targets, state.target)) state.target = -1;
  return hits;
}
