// The spits on screen (card M3.C3, docs/systems/effects.md#projectiles): where each is drawn at the time drawn, the
// trail behind it, how its landing ring glows toward the strike and how each end looks (combat.md#projectiles). The
// spit's landing circle is its attack's warning (Telegraphs.tsx); the ring here marks its edge and ties it to the
// ball. No three here: SpitEffects.tsx draws what these say.
import { PROJECTILE_END, type ProjectileTable } from '@ww/game-core';

/** Heights (m): the ball in its owner's mouth, the top of its arc over the straight line, where it lands. */
export const MOUTH_Y = 1.1;
export const ARC = 2.2;
export const LAND_Y = 0.2;
/** Ghosts in its trail, and the steps between them (the trail reaches back `TRAIL × TRAIL_GAP` steps). */
export const TRAIL = 5;
export const TRAIL_GAP = 1.8;
/** Steps an end shows (the splash, the sparks, the cut's flash). */
export const END_STEPS = 20;

export interface Point {
  x: number;
  y: number;
  z: number;
}

/**
 * Where projectile `i` is drawn `back` steps before `now`: in its owner's mouth before its launch (only the ball
 * itself, `back` 0, shows there), then along its line in an arc to the landing circle's middle on `landAt`. False when
 * nothing shows then (a ghost from before the launch).
 */
export function shotAt(t: ProjectileTable, i: number, now: number, back: number, out: Point): boolean {
  const launch = t.launchAt[i] ?? 0;
  const at = now - back;
  if (at < launch) {
    if (back > 0) return false;
    out.x = t.x[i] ?? 0;
    out.y = MOUTH_Y;
    out.z = t.z[i] ?? 0;
    return true;
  }
  const span = Math.max(1, (t.landAt[i] ?? 0) - launch);
  const k = Math.min(1, (at - launch) / span);
  const fx = t.fromX[i] ?? 0;
  const fz = t.fromZ[i] ?? 0;
  out.x = fx + ((t.toX[i] ?? 0) - fx) * k;
  out.z = fz + ((t.toZ[i] ?? 0) - fz) * k;
  out.y = MOUTH_Y + (LAND_Y - MOUTH_Y) * k + ARC * 4 * k * (1 - k);
  return true;
}

/** Whether projectile `i` is still in its owner's mouth at `now` (its owner winding up: the edge mark lit). */
export function inMouth(t: ProjectileTable, i: number, now: number): boolean {
  return t.used[i] === 1 && now < (t.launchAt[i] ?? 0);
}

/**
 * The landing ring's strength at `now`, its warning begun on `warned` and landing on `land`: faint at first, full as
 * it lands, beating faster as the strike nears; 0 once landed.
 */
export function landingGlow(warned: number, land: number, now: number): number {
  if (now >= land) return 0;
  const k = Math.min(1, Math.max(0, (now - warned) / Math.max(1, land - warned)));
  const beat = 0.5 + 0.5 * Math.sin(now * (0.15 + 0.45 * k));
  return 0.45 + 0.4 * k + 0.15 * beat;
}

/** How an end looks: a splash where it landed, sparks where a wall or a foot stopped it, a teal flash where it was cut. */
export type EndLook = 'splash' | 'spark' | 'cut';

/** The look of a `projectile_ended` by its `amount`; null for one lost with its owner (it simply goes). */
export function endLook(how: number): EndLook | null {
  switch (how) {
    case PROJECTILE_END.landed:
      return 'splash';
    case PROJECTILE_END.wall:
    case PROJECTILE_END.colossus:
      return 'spark';
    case PROJECTILE_END.cut:
      return 'cut';
    default:
      return null;
  }
}

/** How far through its `steps` a burst is at `age` steps: 0 → 1, −1 before it or once gone. */
export function burstPhase(age: number, steps = END_STEPS): number {
  return age < 0 || age >= steps ? -1 : age / steps;
}

/** A burst's size at phase `k` (eased out to 1) and its brightness (fading to 0). */
export const burstGrow = (k: number): number => 1 - (1 - k) ** 3;
export const burstFade = (k: number): number => (1 - k) ** 2;
