// Attacks as state machines (docs/systems/combat.md#attacks): warn → strike → recover. The shape is fixed when the
// warning starts and published at once (`warned`); on the strike step what is inside it then is hurt, through the
// damage path; the attacker rests at least as long as it warned. The floors hold by construction: a warning shorter
// than the shape needs is lengthened, never trusted (docs/game/07-fairness.md#the-floors).
import { type Attack, MIN_WARNING_STEPS, type Zone } from '@ww/shared/schemas';
import { hitColossus, hurtWayfarer } from '../damage';
import type { Hasher } from '../hash';
import { emit, type World } from '../world';
import { inShape, minWarning, type Shape } from './shape';

type AttackKind = Attack['kind'];

/** What a caller (a Hollow's behaviour, a test) asks for. */
export interface AttackSpec {
  /** The attacker's index in its table; −1 for none. */
  readonly owner: number;
  /** An id from the data (the attacker's), carried on the events. */
  readonly ref?: string;
  /** The data's attack kind it comes from (the client picks the attacker's clips by it); none for a support's. */
  readonly kind?: AttackKind;
  readonly shape: Shape;
  /** Steps from the warning to the strike; raised to the shape's floor. */
  readonly warn: number;
  /** Steps of rest after the strike; raised to the warning. */
  readonly rest: number;
  /** Damage to the Wayfarer inside the shape (capped by the damage path). */
  readonly damage: number;
  /** Damage to the colossus when its body reaches into the shape. */
  readonly colossusDamage: number;
  /** The zone a hit on the colossus lands on; else its legs when a foot is in the shape. */
  readonly zone?: Zone;
  /** How far a hit shoves the Wayfarer, in m (the attack's `knockback` in the data); none when left out. */
  readonly knockback?: number;
  /** How much a hit on the colossus wears its stability (a breaker's maul); 0 when left out. */
  readonly stability?: number;
}

export interface AttackState {
  readonly id: number;
  readonly owner: number;
  readonly ref: string | undefined;
  readonly kind: AttackKind | undefined;
  readonly shape: Shape;
  readonly damage: number;
  readonly colossusDamage: number;
  readonly zone: Zone | undefined;
  readonly knockback: number;
  readonly stability: number;
  /** The step the warning started, the step it strikes and the last step of its rest. */
  readonly warned: number;
  readonly strikeAt: number;
  readonly endsAt: number;
  struck: boolean;
}

/** The least warning a spec gets: the shape's floor when it hurts the Wayfarer, half a second whatever it does. */
export function warningFor(spec: Pick<AttackSpec, 'shape' | 'warn' | 'damage'>): number {
  const floor = spec.damage > 0 ? minWarning(spec.shape) : MIN_WARNING_STEPS;
  return Math.max(Math.ceil(spec.warn), floor);
}

/** Starts an attack now: its warning runs from this step; `warned` carries its place, warning and shape. */
export function startAttack(world: World, spec: AttackSpec): AttackState {
  const warn = warningFor(spec);
  const rest = Math.max(Math.ceil(spec.rest), warn);
  const attack: AttackState = {
    id: world.nextAttackId++,
    owner: spec.owner,
    ref: spec.ref,
    kind: spec.kind,
    shape: spec.shape,
    damage: Math.max(spec.damage, 0),
    colossusDamage: Math.max(spec.colossusDamage, 0),
    zone: spec.zone,
    knockback: Math.max(spec.knockback ?? 0, 0),
    stability: Math.max(spec.stability ?? 0, 0),
    warned: world.step,
    strikeAt: world.step + warn,
    endsAt: world.step + warn + rest,
    struck: false,
  };
  world.attacks.push(attack);
  emit(world, 'warned', spec.shape.x, spec.shape.z, {
    subject: attack.id,
    amount: warn,
    shape: spec.shape,
    ...(spec.ref === undefined ? {} : { ref: spec.ref }),
  });
  return attack;
}

/** The attack with this id, while it runs. */
export function findAttack(world: World, id: number): AttackState | undefined {
  return world.attacks.find((a) => a.id === id);
}

/** Whether the owner has an attack warning, striking or resting. */
export function isAttacking(world: World, owner: number): boolean {
  return world.attacks.some((a) => a.owner === owner);
}

/** Stops an attack (its attacker died, Groundbreaker interrupted it): a warning that is cancelled never strikes. */
export function cancelAttack(world: World, id: number): boolean {
  const i = world.attacks.findIndex((a) => a.id === id);
  if (i < 0) return false;
  world.attacks.splice(i, 1);
  return true;
}

/** Cancels every attack of an owner (it died). */
export function cancelAttacksOf(world: World, owner: number): void {
  for (let i = world.attacks.length - 1; i >= 0; i--)
    if (world.attacks[i]?.owner === owner) world.attacks.splice(i, 1);
}

function strike(world: World, a: AttackState): void {
  a.struck = true;
  const s = a.shape;
  emit(world, 'struck', s.x, s.z, { subject: a.id, ...(a.ref === undefined ? {} : { ref: a.ref }) });
  const w = world.wayfarer;
  if (a.damage > 0 && inShape(s, w.x, w.z)) {
    hurtWayfarer(world, {
      amount: a.damage,
      x: s.x,
      z: s.z,
      knockback: a.knockback,
      source: a.id,
      ...refOf(a),
    });
  }
  if (a.colossusDamage > 0) {
    const c = world.colossus;
    const foot = c.feet.some((f, i) => inShape(s, f.x, f.z, world.colossusDef.feet[i]?.radius ?? 0));
    if (foot || inShape(s, c.x, c.z)) {
      const zone = a.zone ?? (foot ? 'legs' : undefined);
      hitColossus(
        world,
        {
          amount: a.colossusDamage,
          x: s.x,
          z: s.z,
          knockback: 0,
          source: a.id,
          stability: a.stability,
          ...refOf(a),
        },
        zone,
      );
    }
  }
}

function refOf(a: AttackState): { ref?: string } {
  return a.ref === undefined ? {} : { ref: a.ref };
}

/** The attacks system: strikes what is due this step, ends what has rested; in the order they started. */
export function runAttacks(world: World): void {
  const list = world.attacks;
  let kept = 0;
  for (let i = 0; i < list.length; i++) {
    const a = list[i] as AttackState;
    if (!a.struck && world.step >= a.strikeAt) strike(world, a);
    if (world.step < a.endsAt) list[kept++] = a;
  }
  list.length = kept;
}

const SHAPE_CODE = { circle: 1, ring: 2, line: 3, cone: 4 } as const;

/** Adds the running attacks to the world's hash, in their order. */
export function hashAttacks(h: Hasher, world: World): void {
  h.int(world.nextAttackId).u32(world.attacks.length);
  for (const a of world.attacks) {
    h.int(a.id)
      .int(a.owner)
      .str(a.ref ?? '')
      .str(a.zone ?? '');
    h.f64(a.damage).f64(a.colossusDamage).f64(a.knockback).f64(a.stability);
    h.int(a.warned).int(a.strikeAt).int(a.endsAt).bool(a.struck);
    hashShape(h, a.shape);
  }
}

/** A shape's part of the hash (an attack's, a support's). */
export function hashShape(h: Hasher, s: Shape): void {
  h.u32(SHAPE_CODE[s.kind]).f64(s.x).f64(s.z);
  if (s.kind === 'circle') h.f64(s.radius);
  else if (s.kind === 'ring') h.f64(s.inner).f64(s.radius);
  else if (s.kind === 'line') h.f64(s.dx).f64(s.dz).f64(s.length).f64(s.width);
  else h.f64(s.dx).f64(s.dz).f64(s.radius).f64(s.angle);
}
