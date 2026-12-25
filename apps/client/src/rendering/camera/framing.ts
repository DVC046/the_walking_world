// The isometric follow camera as numbers (ADR 0024, docs/game/11-art-direction.md#camera-and-light): a
// narrow lens at a fixed yaw and pitch, how much ground each frame holds round the Wayfarer, and where the
// Wayfarer sits in each layout. No three here: `rig.ts` moves it, `FollowCamera.tsx` applies it.
import type { WakeBand } from '@ww/game-core';
import type { Layout } from '../../app/screen-class';

/** About 50° down. */
export const PITCH = (50 * Math.PI) / 180;
/**
 * 225° round: the camera stands at −X −Z of what it looks at, so screen-up is world +X +Z (north-east on a
 * map whose rows run +Z): the route walks up the screen with the ground ahead of the Wayfarer in view. Input
 * maps the stick through this angle (card M0.C2).
 */
export const YAW = (5 * Math.PI) / 4;
/** A narrow lens: orthographic-feeling, with a little depth. */
export const FOV = 30;

/** The unit vector from what the camera looks at toward the camera. */
export const VIEW_DIRECTION = {
  x: Math.cos(PITCH) * Math.sin(YAW),
  y: Math.sin(PITCH),
  z: Math.cos(PITCH) * Math.cos(YAW),
} as const;

/**
 * The compositions: **wake** holds the Wayfarer with the colossus near (fighting beside it), **explore**
 * comes closer when the Wayfarer is out on their own, **boss** pulls back for a mini-boss and a colossus
 * moment. Each holds at least this much ground round its centre, in m (width across the screen, depth up
 * it).
 */
export type Frame = 'wake' | 'explore' | 'boss';
export const FRAMES: Record<Frame, { width: number; depth: number }> = {
  wake: { width: 16, depth: 24 },
  explore: { width: 13, depth: 19 },
  boss: { width: 24, depth: 34 },
};

/**
 * The frame for the Wayfarer's band (the simulation's `world.wake.band`, as the HUD reads it): the Wake's inside it,
 * closer once out on their own; a mini-boss on the field pulls back to `boss` (the encounters, M3; a test hook now).
 */
export function frameFor(band: WakeBand, boss = false): Frame {
  if (boss) return 'boss';
  return band === 'wake' ? 'wake' : 'explore';
}

/**
 * The play area in each layout: the share of the window the world may fill before the HUD (`width`,
 * `height`), and how far the Wayfarer sits from the window's centre as a share of it (`x` to the right,
 * `y` down: slightly below centre, so more of what comes is in view), and the share of each frame's ground
 * it holds (`hold`): an upright phone is held by its narrow width, so it holds less across and the Wayfarer
 * reads clearly (about 45 px tall at 390×844); a sideways phone is held by its short height and holds less too
 * (the Wayfarer about 30 px tall at 844×390, 20 with the whole frame).
 */
export const LAYOUT_FRAMING: Record<
  Layout,
  { width: number; height: number; x: number; y: number; hold: number }
> = {
  column: { width: 1, height: 0.78, x: 0, y: 0.08, hold: 0.65 },
  wide: { width: 0.9, height: 0.82, x: 0, y: 0.07, hold: 1 },
  docked: { width: 0.72, height: 0.88, x: 0.06, y: 0.06, hold: 1 },
  sideways: { width: 0.7, height: 0.86, x: 0, y: 0.06, hold: 0.7 },
};

/** The camera's distance from what it looks at so that `frame` fits the play area of a window of `aspect`. */
export function distanceFor(frame: Frame, layout: Layout, aspect: number): number {
  const f = FRAMES[frame];
  const area = LAYOUT_FRAMING[layout];
  // Ground depth is foreshortened by the pitch; the view's height must hold it, its width the frame's width.
  const height =
    area.hold * Math.max((f.depth * Math.sin(PITCH)) / area.height, f.width / (aspect * area.width));
  return height / 2 / Math.tan((FOV * Math.PI) / 360);
}

/** The colossus pulls the view toward it by this share of the way, when it is within `LEAN_RANGE` m. */
export const LEAN = 0.3;
export const LEAN_RANGE = 30;
/** …but never more than this, in m: the Wayfarer stays prominent. */
export const LEAN_MAX = 5;

/** The point the camera looks at: the Wayfarer, leaning toward a colossus near enough. */
export function aimPoint(
  wayfarer: { x: number; z: number },
  colossus: { x: number; z: number } | undefined,
): { x: number; z: number } {
  if (!colossus) return { x: wayfarer.x, z: wayfarer.z };
  const dx = colossus.x - wayfarer.x;
  const dz = colossus.z - wayfarer.z;
  const d = Math.hypot(dx, dz);
  if (d === 0 || d > LEAN_RANGE) return { x: wayfarer.x, z: wayfarer.z };
  const lean = Math.min(d * LEAN, LEAN_MAX) / d;
  return { x: wayfarer.x + dx * lean, z: wayfarer.z + dz * lean };
}
