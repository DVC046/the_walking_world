// The Guardian's Wake and the distance bands (docs/systems/exploration.md, docs/game/05-exploration.md#the-wake): the
// one place that says how far the Wayfarer stands from the colossus. `wakeBand` reads the band from where both stand
// now (the walk, the Mark and the damage path ask it mid-step); the `wake` system keeps the band the step ended in
// (`world.wake.band`, what the screen reads), emits `wake_left` and `wake_entered` when it crosses the Wake's edge, and
// gives health back inside the Wake once the Wayfarer has gone unhit a while.
import { type Colossus, STEPS_PER_SECOND } from '@ww/shared/schemas';
import type { Hasher } from '../hash';
import { emit, type World } from '../world';

/** The four distance bands, nearest first (05-exploration.md#distance-bands). */
export const WAKE_BANDS = ['wake', 'exploring', 'far', 'lost'] as const;
export type WakeBand = (typeof WAKE_BANDS)[number];

/** Steps the Wayfarer must go unhit inside the Wake before its health comes back (3 s). */
export const REGEN_QUIET = 3 * STEPS_PER_SECOND;

export interface WakeState {
  /** The band the last step ended in (the start's before the first). */
  band: WakeBand;
  /** Health owed but not yet whole, in sixtieths of a point: regeneration adds `regen` a step, gives back whole points. */
  heal: number;
}

/**
 * The band at a squared distance from the colossus's centre: the Wake up to `radius` m, exploring up to `far`, far up to
 * `lost`, lost beyond. Each edge belongs to the nearer band.
 */
export function bandAt(wake: Colossus['wake'], distance2: number): WakeBand {
  if (distance2 <= wake.radius * wake.radius) return 'wake';
  if (distance2 <= wake.far * wake.far) return 'exploring';
  if (distance2 <= wake.lost * wake.lost) return 'far';
  return 'lost';
}

/** The band the Wayfarer stands in now, from where it and the colossus stand. */
export function wakeBand(world: World): WakeBand {
  const w = world.wayfarer;
  const c = world.colossus;
  return bandAt(world.colossusDef.wake, (w.x - c.x) ** 2 + (w.z - c.z) ** 2);
}

/** Whether the band lies beyond `far`: the colossus waits at its waiting speed. */
export function isFar(band: WakeBand): boolean {
  return band === 'far' || band === 'lost';
}

/** The multiplier on the damage the Wayfarer takes now: the Wake's `damageTaken` inside it, else 1. */
export function wakeDamageTaken(world: World): number {
  return wakeBand(world) === 'wake' ? world.colossusDef.wake.damageTaken : 1;
}

/**
 * The least vitality a blow can leave the colossus now: while the Wayfarer is far or lost, `wake.holds` of its most
 * (rounded up), or what it has if that is less; else 0.
 */
export function vitalityFloor(world: World): number {
  if (!isFar(wakeBand(world))) return 0;
  const c = world.colossus;
  return Math.min(c.vitality, Math.ceil(c.maxVitality * world.colossusDef.wake.holds));
}

export function createWakeState(band: WakeBand): WakeState {
  return { band, heal: 0 };
}

export function hashWake(h: Hasher, state: WakeState): void {
  h.int(WAKE_BANDS.indexOf(state.band)).f64(state.heal);
}

/**
 * The `wake` system: the band the step ends in, `wake_entered` or `wake_left` (at the Wayfarer, `ref` the band it is in
 * now) when it crosses the Wake's edge; inside the Wake, standing, hurt and unhit for `REGEN_QUIET` steps, health comes
 * back `wake.regen` a second, whole points at a time.
 */
export function runWake(world: World): void {
  const state = world.wake;
  const w = world.wayfarer;
  const band = wakeBand(world);
  if (band !== state.band) {
    if (band === 'wake') emit(world, 'wake_entered', w.x, w.z, { ref: band });
    else if (state.band === 'wake') emit(world, 'wake_left', w.x, w.z, { ref: band });
    state.band = band;
  }
  const regen = world.colossusDef.wake.regen;
  if (
    band !== 'wake' ||
    regen <= 0 ||
    w.health <= 0 ||
    w.health >= w.maxHealth ||
    world.step - w.hurtAt < REGEN_QUIET
  ) {
    state.heal = 0;
    return;
  }
  state.heal += regen;
  const whole = Math.floor(state.heal / STEPS_PER_SECOND);
  if (whole <= 0) return;
  state.heal -= whole * STEPS_PER_SECOND;
  w.health = Math.min(w.maxHealth, w.health + whole);
}
