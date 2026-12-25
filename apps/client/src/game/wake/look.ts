// The Wake and the way back as numbers for the screen (card M2.C1, docs/systems/wake-screen.md): how bright
// the Wake's ring is after a crossing, when the route ahead shows, what the recall button paints and how thin the
// music grows by the band. No three and no DOM: the ring, the route and the tether (WakeEffects.tsx), the recall button
// (ui/hud/RecallButton.tsx) and the HUD read these. The band is the simulation's (`world.wake.band`), never measured here.
import {
  RECALL_COOLDOWN,
  RECALL_HOLD,
  recallCooldown,
  recallOffered,
  type SimEvent,
  type WakeBand,
  type World,
} from '@ww/game-core';

/** The ring's brightness at rest, and the steps a crossing brightens it over (it fades back along them). */
export const RING_REST = 0.16;
export const RING_GLOW_STEPS = 45;
/** The route ahead shows this many steps after leaving the Wake (4 s), fading in and out over `ROUTE_FADE`. */
export const ROUTE_STEPS = 240;
export const ROUTE_FADE = 30;
/** How far ahead of the colossus the route is drawn (m), and a dash every `ROUTE_DASH` m along it. */
export const ROUTE_AHEAD = 40;
export const ROUTE_DASH = 2.5;
/** The recall's streak and landing flash after the flight, in steps. */
export const PULL_STEPS = 30;
/**
 * The recall's flight on screen, in steps (card M5.C4): the simulation sets the Wayfarer down beside the colossus in one
 * step; the screen draws it along its streak over these, over an arc `FLIGHT_ARC` m high at its middle, and the camera
 * glides with it.
 */
export const RECALL_FLIGHT = 36;
export const FLIGHT_ARC = 2.5;

/** How far through the flight the screen is `since` steps after the pull, 0 to 1; −1 outside it. */
export function flightTime(since: number): number {
  return since >= 0 && since < RECALL_FLIGHT ? since / RECALL_FLIGHT : -1;
}

/** The share of the way flown at `k` of the flight's time: smooth at both ends (it leaves and lands softly). */
export function flightShare(k: number): number {
  return k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
}

/** The flight's height over the ground at `k` of its time (m). */
export function flightHeight(k: number): number {
  return k > 0 && k < 1 ? FLIGHT_ARC * Math.sin(Math.PI * k) : 0;
}

/** The ring's brightness at `now` (steps, drawn time), the Wake's edge last crossed at `crossedAt` (−1: never). */
export function ringGlow(now: number, crossedAt: number): number {
  if (crossedAt < 0) return RING_REST;
  const since = now - crossedAt;
  if (since < 0 || since >= RING_GLOW_STEPS) return RING_REST;
  const k = 1 - since / RING_GLOW_STEPS;
  return RING_REST + (1 - RING_REST) * k * k;
}

/**
 * The route's opacity, 0 to 1: for `ROUTE_STEPS` after leaving the Wake at `leftAt` (−1: not yet), and while the
 * Wayfarer is outside it in a quiet phase (`quietOutside`), fading in and out at its ends.
 */
export function routeShown(now: number, leftAt: number, quietOutside: boolean): number {
  let k = 0;
  if (leftAt >= 0) {
    const since = now - leftAt;
    if (since >= 0 && since < ROUTE_STEPS)
      k = Math.min(1, since / ROUTE_FADE, (ROUTE_STEPS - since) / ROUTE_FADE);
  }
  return quietOutside ? 1 : Math.max(0, k);
}

/** Whether the encounter's phase under way is a quiet one (the data's `kind`, never a content id). */
export function quietPhase(world: Pick<World, 'encounter'>): boolean {
  const e = world.encounter;
  return e.def?.phases[e.phase]?.kind === 'quiet';
}

/** What the recall button paints each frame. */
export interface RecallPaint {
  /** The button shows: standing, outside the Wake, the map not ended. */
  offered: boolean;
  /** The hold so far, 0 to 1 (the ring filling). */
  hold: number;
  /** The rest left, 1 just used → 0 ready. */
  cooldown: number;
  /** Beyond the lost band: ready at once, the button calls. */
  lost: boolean;
}

export function makeRecallPaint(): RecallPaint {
  return { offered: false, hold: 0, cooldown: 0, lost: false };
}

/** The recall as the button shows it now, into `out`. */
export function recallPaint(world: World, out: RecallPaint): RecallPaint {
  out.offered = recallOffered(world);
  out.hold = Math.min(1, world.recall.progress / RECALL_HOLD);
  out.cooldown = Math.min(1, recallCooldown(world) / RECALL_COOLDOWN);
  out.lost = world.wake.band === 'lost';
  return out;
}

/**
 * How thin the music grows by the band (docs/game/12-audio.md): 0 the whole theme inside the Wake, 1 the thinnest
 * beyond the lost band. The audio (M5) reads it through `music.ts`.
 */
export function musicThin(band: WakeBand): number {
  switch (band) {
    case 'wake':
      return 0;
    case 'exploring':
      return 0.35;
    case 'far':
      return 0.7;
    case 'lost':
      return 1;
  }
}

/** The step the Wake's edge was last crossed and the Wake last left, from a frame's events (kept by the caller). */
export interface Crossings {
  crossedAt: number;
  leftAt: number;
  /** The last recall: its step and where it landed (the tether's end). */
  pulledAt: number;
  px: number;
  pz: number;
}

export function makeCrossings(): Crossings {
  return { crossedAt: -1, leftAt: -1, pulledAt: -1, px: 0, pz: 0 };
}

export function noteCrossings(c: Crossings, events: readonly SimEvent[]): void {
  for (const e of events) {
    if (e.type === 'wake_entered') c.crossedAt = e.step;
    else if (e.type === 'wake_left') {
      c.crossedAt = e.step;
      c.leftAt = e.step;
    } else if (e.type === 'recalled') {
      c.pulledAt = e.step;
      c.px = e.x;
      c.pz = e.z;
    }
  }
}
