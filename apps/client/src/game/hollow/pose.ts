// Which clip a Hollow plays and how far through it (docs/systems/effects.md). The clips are the
// asset's contract (docs/game/compendium/hollow.md): a way of moving, `<attack>_wind` held over the warning and
// `<attack>` at the strike, `hurt`, `die`. The simulation publishes the state; a clip of normalized length is
// stretched over it: the wind over exactly the warning, so the pose and the ground marking end together. No three
// here and no content id: the attack's kind is the data's, carried on the attack under way.
import { type AttackState, chargeRunSteps, LEAP_STEPS, planAttack } from '@ww/game-core';
import type { Attack, Enemy } from '@ww/shared/schemas';

/** The ways of moving a Hollow's model may have, in the order one is chosen. */
export const MOVE_CLIPS = ['crawl', 'run', 'walk', 'stalk', 'idle'] as const;

/** Steps the strike clip runs from the strike; the hurt clip and the hit's flash from the hit. */
export const STRIKE_STEPS = 18;
export const HURT_STEPS = 12;
/** Steps the body crumbles (the `die` clip), then sinks into the ash. */
export const DIE_STEPS = 36;
export const SINK_STEPS = 24;
/** A body's stride in its radii: the move clip loops once per stride walked. */
export const STRIDE_RADII = 4;
/** Loops a second of the move clip when standing (a slow breath, never frozen). */
export const IDLE_RATE = 0.4;
/**
 * Attacks that carry the body before their strike (the simulation moves it over the ground over these last steps of the
 * warning): the strike clip plays over that flight, its height the clip's own, and lands at `LAND_AT` of it on the
 * strike's step (card M2.C3). The kind is an attack's, not a content id.
 */
export const FLIGHT_STEPS: Partial<Record<Attack['kind'], number>> = { leap: LEAP_STEPS };
/** Where in a flight's clip the body lands (the Hollow Stalker's `leap`: down by 0.75, crouched at 0.85). */
export const LAND_AT = 0.8;
/** Steps the rest of a flight's clip plays after the landing. */
export const LAND_STEPS = 10;
/** A roused guard's eyes (card M2.C3): they flare up over this many steps and glow while it hunts. */
export const ROUSE_GLOW_STEPS = 12;

export interface KindClips {
  /** Indices into the model's clips; −1 where it has none. */
  readonly move: number;
  readonly hurt: number;
  readonly die: number;
  /** By the attack's kind: its wind and strike clips. */
  readonly attacks: Partial<Record<Attack['kind'], { readonly wind: number; readonly strike: number }>>;
  /**
   * By the attack's kind: the steps it runs over the ground at the end of a warning `span` steps long (a charge: its
   * length at its speed, the simulation's `chargeRunSteps`). The strike clip plays over that run and ends on the strike.
   */
  readonly runs: Partial<Record<Attack['kind'], (span: number) => number>>;
}

/** The clips of a kind, found by name among its model's (`names`, in the model's order). */
export function kindClips(def: Enemy, names: readonly string[]): KindClips {
  const at = (name: string) => names.indexOf(name);
  const move = MOVE_CLIPS.map(at).find((i) => i >= 0) ?? -1;
  const attacks: Partial<Record<Attack['kind'], { wind: number; strike: number }>> = {};
  for (const attack of def.attacks) {
    const wind = at(`${attack.kind}_wind`);
    if (wind >= 0) attacks[attack.kind] = { wind, strike: at(attack.kind) };
  }
  // A kind without its own wind borrows one that shows the same shape (a Ravager's bite winds up like its charge),
  // and strikes with its own clip where the model has one.
  const shape = (attack: Attack) => planAttack(attack, 0, 0, 0, 1).shape.kind;
  for (const attack of def.attacks) {
    if (attacks[attack.kind]) continue;
    const like = def.attacks.find((other) => attacks[other.kind] && shape(other) === shape(attack));
    const borrowed = like && attacks[like.kind];
    if (!borrowed) continue;
    const strike = at(attack.kind);
    attacks[attack.kind] = { wind: borrowed.wind, strike: strike >= 0 ? strike : borrowed.strike };
  }
  const runs: Partial<Record<Attack['kind'], (span: number) => number>> = {};
  for (const attack of def.attacks)
    if (attack.kind === 'charge') runs.charge = (span) => chargeRunSteps(attack, span);
  return { move, hurt: at('hurt'), die: at('die'), attacks, runs };
}

export interface HollowPose {
  /** The clip (−1: the model's rest pose) and how far through it, 0 to 1. */
  clip: number;
  phase: number;
  /** The warning's tell, 0 to 1 (the body tints violet as it winds up). */
  tell: number;
  /** A hit's flash, 1 at the hit fading to 0. */
  flash: number;
  /** In a charge's run: the strike clip over the simulation's last steps of the warning. */
  running: boolean;
}

export function createPose(): HollowPose {
  return { clip: -1, phase: 0, tell: 0, flash: 0, running: false };
}

/**
 * The pose of a living Hollow at `now` (steps): `attack` its attack under way, `hurtAt` the step it was last hit,
 * `cycle` how far its move clip has run (loops). Writes into `out` and returns it.
 */
export function hollowPose(
  clips: KindClips,
  attack: Pick<AttackState, 'kind' | 'warned' | 'strikeAt'> | undefined,
  now: number,
  hurtAt: number,
  cycle: number,
  out: HollowPose,
): HollowPose {
  const since = now - hurtAt;
  out.flash = since >= 0 && since < HURT_STEPS ? 1 - since / HURT_STEPS : 0;
  out.tell = 0;
  out.running = false;
  const own = attack?.kind ? clips.attacks[attack.kind] : undefined;
  if (attack && own) {
    const span = Math.max(1, attack.strikeAt - attack.warned);
    const kind = attack.kind as Attack['kind'];
    const run = own.strike >= 0 ? Math.min(clips.runs[kind]?.(span) ?? 0, span - 1) : 0;
    const flight = own.strike >= 0 && run === 0 ? Math.min(FLIGHT_STEPS[kind] ?? 0, span - 1) : 0;
    if (run > 0) {
      // The wind-up until the run, then the strike clip over the run (the simulation's last steps of the warning),
      // ending on the strike: the body arrives as the blow lands, then moves again.
      const start = attack.strikeAt - run;
      if (now >= start && now < attack.strikeAt) {
        out.clip = own.strike;
        out.phase = (now - start) / run;
        out.tell = 1;
        out.running = true;
        return out;
      }
      if (now < start) {
        out.clip = own.wind;
        out.phase = Math.min(1, Math.max(0, (now - attack.warned) / (start - attack.warned)));
        out.tell = Math.min(1, Math.max(0, (now - attack.warned) / span));
        return out;
      }
    } else if (flight > 0) {
      // The crouch over the warning until the flight, the flight over its steps, the landing after the strike.
      const lift = attack.strikeAt - flight;
      if (now >= lift && now < attack.strikeAt + LAND_STEPS) {
        out.clip = own.strike;
        out.phase =
          now < attack.strikeAt
            ? (LAND_AT * (now - lift)) / flight
            : LAND_AT + ((1 - LAND_AT) * (now - attack.strikeAt)) / LAND_STEPS;
        out.tell = now < attack.strikeAt ? 1 : 0;
        return out;
      }
      if (now < lift) {
        out.clip = own.wind;
        out.phase = Math.min(1, Math.max(0, (now - attack.warned) / (lift - attack.warned)));
        out.tell = Math.min(1, Math.max(0, (now - attack.warned) / span));
        return out;
      }
    } else if (now < attack.strikeAt) {
      out.clip = own.wind;
      out.phase = Math.min(1, Math.max(0, (now - attack.warned) / span));
      out.tell = out.phase;
      return out;
    }
    if (flight === 0 && run === 0 && now < attack.strikeAt + STRIKE_STEPS && own.strike >= 0) {
      out.clip = own.strike;
      out.phase = (now - attack.strikeAt) / STRIKE_STEPS;
      return out;
    }
  }
  if (out.flash > 0 && clips.hurt >= 0) {
    out.clip = clips.hurt;
    out.phase = 1 - out.flash;
    return out;
  }
  out.clip = clips.move;
  out.phase = cycle - Math.floor(cycle);
  return out;
}

/** A guard's eyes, 0 to 1: dark at its post (`rousedAt` −1), flaring up from the growl and glowing while it hunts. */
export function rousedGlow(now: number, rousedAt: number): number {
  if (rousedAt < 0) return 0;
  return Math.min(1, Math.max(0, (now - rousedAt) / ROUSE_GLOW_STEPS));
}

/**
 * How a fallen body shows `age` steps after it fell: the `die` clip's phase, then how far it has sunk (0 to 1),
 * written into `out`; false once it is gone.
 */
export function fallenPose(age: number, out: { phase: number; sunk: number }): boolean {
  if (!(age >= 0 && age < DIE_STEPS + SINK_STEPS)) return false;
  out.phase = Math.min(1, age / DIE_STEPS);
  out.sunk = age < DIE_STEPS ? 0 : (age - DIE_STEPS) / SINK_STEPS;
  return true;
}

/** The frame of a clip sampled at `frames + 1` keys for `phase` (looping clips wrap; the rest hold their end). */
export function frameAt(phase: number, frames: number, loop: boolean): number {
  const p = loop ? phase - Math.floor(phase) : Math.min(1, Math.max(0, phase));
  return Math.min(frames, Math.round(p * frames));
}
