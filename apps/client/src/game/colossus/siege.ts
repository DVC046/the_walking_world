// The siege on screen (card M3.C3, docs/systems/journey.md#the-siege): the colossus's slam timed so its blow lands on
// each strike at the rocks (`obstacle_struck`), the rocks' `break` clip held at the work done, and the way they face.
// No three here: SiegeRocks.tsx and ColossusActor.tsx draw what these say.
import { besieging, type World } from '@ww/game-core';
import { MOMENT_CLIPS, type Moment, momentPhase } from '../skills/look';

/** A siege's blow plays as a moment of no support. */
export const SIEGE_SUBJECT = -2;
/** Steps from the slam's start to its blow, at most (a quicker strike plays it faster). */
export const SIEGE_LEAD = 48;
/** The rocks' clip runs a stage (a third) in this many seconds after a strike. */
export const STAGE_SECONDS = 1;
/** Once broken, the rubble lies this long, then sinks out of sight over `SINK_SECONDS` (gone once broken). */
export const LIE_SECONDS = 2.5;
export const SINK_SECONDS = 2;

/** The step of the next strike at the rocks; −1 when none is coming (no siege at work, or a stagger). */
export function nextStrike(world: World): number {
  if (!besieging(world)) return -1;
  const s = world.siege;
  return world.step - 1 + (s.every - s.work);
}

/**
 * The slam that lands on the next strike once its wind-up should have begun by `now` (steps drawn); null when none is
 * due, when it already plays (`current`), or while a support's moment is under way (the colossus's own blow first).
 */
export function siegeMoment(world: World, current: Moment | null, now: number): Moment | null {
  const next = nextStrike(world);
  if (next < 0) return null;
  const lead = Math.max(1, Math.min(SIEGE_LEAD, world.siege.every));
  const start = next - lead;
  if (now < start) return null;
  if (current?.subject === SIEGE_SUBJECT && current.start === start) return null;
  if (current && current.subject !== SIEGE_SUBJECT && momentPhase(current, now) < 1) return null;
  const slam = MOMENT_CLIPS.slam ?? { clip: 'slam', hit: 0.7, arms: true };
  return { clip: slam.clip, start, rate: slam.hit / lead, arms: slam.arms, subject: SIEGE_SUBJECT };
}

/** Where the rocks' `break` clip stands (0 → 1): the share of the strikes landed. */
export function breakTarget(struck: number, strikes: number, broken: boolean): number {
  if (broken) return 1;
  return strikes > 0 ? Math.min(1, struck / strikes) : 0;
}

/** The clip's place eased toward `target` by `dt` seconds: a stage a `STAGE_SECONDS`, never backward. */
export function breakEase(shown: number, target: number, dt: number): number {
  return shown >= target ? shown : Math.min(target, shown + dt / (3 * STAGE_SECONDS));
}

/** How far the broken rubble has sunk (0 → 1) `since` seconds after the clip came to its end; 1 is gone. */
export function sinkShare(since: number): number {
  return Math.min(1, Math.max(0, (since - LIE_SECONDS) / SINK_SECONDS));
}

/**
 * The yaw that turns the rocks' front (+z) back down the road (toward the colossus coming), their length across it:
 * from the route's segment nearest `(x, z)`.
 */
export function roadYaw(x: number, z: number, route: readonly { x: number; z: number }[]): number {
  let best = Number.POSITIVE_INFINITY;
  let dx = 0;
  let dz = 1;
  for (let i = 0; i + 1 < route.length; i++) {
    const a = route[i] as { x: number; z: number };
    const b = route[i + 1] as { x: number; z: number };
    const sx = b.x - a.x;
    const sz = b.z - a.z;
    const len2 = sx * sx + sz * sz;
    if (!(len2 > 0)) continue;
    const t = Math.min(1, Math.max(0, ((x - a.x) * sx + (z - a.z) * sz) / len2));
    const d2 = (a.x + sx * t - x) ** 2 + (a.z + sz * t - z) ** 2;
    if (d2 < best) {
      best = d2;
      dx = sx;
      dz = sz;
    }
  }
  return Math.atan2(-dx, -dz);
}
