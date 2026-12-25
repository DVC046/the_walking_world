// One damage path (docs/systems/combat.md#the-damage-path): every hit on the Wayfarer, the colossus's zones and the
// Hollow goes through here. Armour takes its share, then the multipliers; a hit on the Wayfarer is capped at
// `MAX_HIT_DAMAGE`, refused during its mercy, and knocks it back over a few steps (the damage system moves it, against
// the walls). The colossus never hurts the Wayfarer: its blows only push (`pushWayfarer`).
import { MAX_HIT_DAMAGE, STEPS_PER_SECOND, type Zone } from '@ww/shared/schemas';
import { direction } from './attack/shape';
import { vitalityFloor, wakeDamageTaken } from './colossus/wake';
import { standingFeet } from './colossus/walk';
import { moveBody, overlapsCircle } from './move/collide';
import { dashShields } from './wayfarer/skills/state';
import { emit, type World } from './world';

/** A knockback is spread over this many steps, so it reads as a shove and not a jump. */
export const KNOCKBACK_STEPS = 8;
/** How far a Hollow's hit shoves the Wayfarer, in m (the attack data carries no knockback yet). */
export const HIT_KNOCKBACK = 0.8;

/** One blow: how much, where it came from, how far it shoves, who struck it (an attack's id) and an id from data. */
export interface Blow {
  readonly amount: number;
  /** Where it came from: the knockback points away from here. */
  readonly x: number;
  readonly z: number;
  readonly knockback: number;
  readonly source: number;
  readonly ref?: string;
  /** How much it wears the colossus's stability (a breaker's maul); none when left out. */
  readonly stability?: number;
}

/**
 * What a blow takes after armour (a share, 0–0.8) and a multiplier (the Wake, boons): a whole number, at least 1 when
 * anything is left, never below 0.
 */
export function dealtDamage(amount: number, armour = 0, taken = 1): number {
  if (!(amount > 0) || !(taken > 0)) return 0;
  const left = amount * (1 - Math.min(Math.max(armour, 0), 1)) * taken;
  return left > 0 ? Math.max(1, Math.round(left)) : 0;
}

/** The share of a knockback a body of `mass` takes (0 takes it all, 1 never moves), in m. */
export function knockDistance(knockback: number, mass: number): number {
  return knockback * (1 - Math.min(Math.max(mass, 0), 1));
}

/** Whether the Wayfarer can be hurt now: standing, and not in its mercy. */
export function canHurtWayfarer(world: World): boolean {
  const w = world.wayfarer;
  return w.health > 0 && world.step > w.mercyUntil;
}

function shove(world: World, fromX: number, fromZ: number, distance: number): void {
  if (!(distance > 0)) return;
  const w = world.wayfarer;
  const { dx, dz } = direction(fromX, fromZ, w.x, w.z);
  const speed = (distance / KNOCKBACK_STEPS) * STEPS_PER_SECOND;
  w.kx = dx * speed;
  w.kz = dz * speed;
  w.knockSteps = KNOCKBACK_STEPS;
}

/**
 * A Hollow's blow on the Wayfarer: refused while it is down or in its mercy; otherwise ×the Wake's `damageTaken` inside
 * it (`colossus/wake.ts`) and ×`stats.damageTaken` (boons), at most `MAX_HIT_DAMAGE`, the
 * mercy starts, the knockback starts, `wayfarer_hurt` (its place, the damage, the attack, the ref) and, at no health
 * left, `wayfarer_fell`. Returns the damage dealt.
 */
export function hurtWayfarer(world: World, blow: Blow): number {
  if (!canHurtWayfarer(world)) return 0;
  const w = world.wayfarer;
  const taken = wakeDamageTaken(world) * world.stats.damageTaken;
  const dealt = Math.min(dealtDamage(blow.amount, 0, taken), MAX_HIT_DAMAGE, w.health);
  if (dealt <= 0) return 0;
  w.health -= dealt;
  w.hurtAt = world.step;
  w.mercyUntil = world.step + world.wayfarerDef.mercy;
  const extra = { subject: blow.source, amount: dealt, ...(blow.ref === undefined ? {} : { ref: blow.ref }) };
  emit(world, 'wayfarer_hurt', w.x, w.z, extra);
  shove(world, blow.x, blow.z, blow.knockback);
  if (w.health <= 0) {
    w.health = 0;
    emit(world, 'wayfarer_fell', w.x, w.z, extra);
  }
  return dealt;
}

/** The colossus's push (a footfall, a sweep): it moves the Wayfarer and never hurts it; an invulnerable dash skips it. */
export function pushWayfarer(world: World, fromX: number, fromZ: number, distance: number): void {
  if (dashShields(world.skills, world.step)) return;
  shove(world, fromX, fromZ, distance);
}

/**
 * A blow on the colossus: its armour takes its share, the rest comes off its vitality (down to `vitalityFloor`: it holds
 * while the Wayfarer is far) and, when given and the colossus
 * has it, the zone's integrity (`zone_hit`: the zone's index and name, the damage); a zone at no integrity breaks once
 * (`zone_broken`; what breaking costs: colossus/combat). A blow's `stability` wears the colossus's stability; at 0 it
 * staggers for its `staggerSteps` (`staggered`, `amount` the steps), unless a stagger already runs. Returns the damage
 * dealt.
 */
export function hitColossus(world: World, blow: Blow, zone?: Zone): number {
  const c = world.colossus;
  const dealt = Math.min(
    dealtDamage(blow.amount, world.colossusDef.armour),
    c.vitality - vitalityFloor(world),
  );
  if (dealt <= 0) return 0;
  c.vitality -= dealt;
  c.hurtAt = world.step;
  if ((blow.stability ?? 0) > 0 && c.staggerUntil < world.step) {
    c.stability = Math.max(c.stability - (blow.stability ?? 0), 0);
    if (c.stability === 0) {
      const steps = world.colossusDef.staggerSteps;
      c.staggerUntil = world.step + steps;
      emit(world, 'staggered', c.x, c.z, {
        amount: steps,
        ...(blow.ref === undefined ? {} : { ref: blow.ref }),
      });
    }
  }
  const index = zone === undefined ? -1 : c.zones.findIndex((z) => z.zone === zone);
  const z = index >= 0 ? c.zones[index] : undefined;
  if (z) {
    z.integrity = Math.max(z.integrity - dealt, 0);
    emit(world, 'zone_hit', blow.x, blow.z, { subject: index, amount: dealt, ref: z.zone });
    if (z.integrity === 0 && !z.broken) {
      z.broken = true;
      emit(world, 'zone_broken', blow.x, blow.z, { subject: index, ref: z.zone });
    }
  } else {
    emit(world, 'zone_hit', blow.x, blow.z, { subject: -1, amount: dealt });
  }
  return dealt;
}

/** What `hitTarget` needs of a target: its health (a Hollow's, in its table). */
export interface Health {
  health: number;
}

/**
 * A blow on anything with health and no mercy (a Hollow): armour, a multiplier, no cap; `hit` at (x, z) with the
 * target's index as subject. Returns the damage dealt; the caller removes what fell (`health` 0).
 */
export function hitTarget(
  world: World,
  target: Health,
  subject: number,
  x: number,
  z: number,
  amount: number,
  options: { armour?: number; taken?: number; ref?: string } = {},
): number {
  const dealt = Math.min(dealtDamage(amount, options.armour, options.taken), Math.max(target.health, 0));
  if (dealt <= 0) return 0;
  target.health -= dealt;
  emit(world, 'hit', x, z, {
    subject,
    amount: dealt,
    ...(options.ref === undefined ? {} : { ref: options.ref }),
  });
  return dealt;
}

const scratch = { x: 0, z: 0, vx: 0, vz: 0 };

/** The damage system: a knockback under way moves the Wayfarer its share of the shove, sliding along walls and feet. */
export function runDamage(world: World): void {
  const w = world.wayfarer;
  if (w.knockSteps <= 0) return;
  const r = world.wayfarerDef.radius;
  scratch.x = w.x;
  scratch.z = w.z;
  scratch.vx = w.kx;
  scratch.vz = w.kz;
  const feet = standingFeet(world).filter((f) => !overlapsCircle(w.x, w.z, r, f));
  moveBody(world.map, scratch, r, feet);
  w.x = scratch.x;
  w.z = scratch.z;
  // A wall it met took that part of the shove away.
  w.kx = scratch.vx;
  w.kz = scratch.vz;
  w.knockSteps--;
  if (w.knockSteps === 0) {
    w.kx = 0;
    w.kz = 0;
  }
}
