// What the colossus must not hide (card M5.C4, docs/systems/camera.md#out-of-the-way): beside the Wayfarer, the places
// whose line of sight from the camera fades its parts, and what the camera holds beside the Wayfarer at a siege. A boss
// on the field goes for the legs and stands half behind them; at the siege the body stands between the camera and the
// rocks it strikes. By rank and stage, never a content id (ADR 0013). No three here: ColossusActor.tsx and Play.tsx
// read these.
import { defOf, SIEGE_WORKING, type World } from '@ww/game-core';
import { shownBoss } from '../boss/look';

export interface Sight {
  x: number;
  y: number;
  z: number;
}

/** The heights the lines of sight aim at (m): a boss's middle, the rocks' middle. */
export const BOSS_SIGHT = 2;
export const ROCKS_SIGHT = 1.5;
/** The siege's rocks are held in the view beside the Wayfarer within this distance of it (m). */
export const SIEGE_REACH = 24;

/** A pool of the sights beyond the Wayfarer's, written by `sightsBeyond`. */
export function makeSights(): [Sight, Sight] {
  return [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ];
}

/**
 * Writes into `out` the places beside the Wayfarer that the colossus fades its parts in front of: a boss on the field,
 * the rocks while the siege works. Returns how many were written (0 to 2).
 */
export function sightsBeyond(world: World, out: [Sight, Sight]): number {
  let n = 0;
  const t = world.hollow.table;
  const i = shownBoss(world);
  if (i >= 0 && defOf(t, i).rank === 'boss') {
    const s = out[n++] as Sight;
    s.x = t.x[i] ?? 0;
    s.y = BOSS_SIGHT;
    s.z = t.z[i] ?? 0;
  }
  const siege = world.siege;
  if (siege.stage === SIEGE_WORKING) {
    const s = out[n++] as Sight;
    s.x = siege.x;
    s.y = ROCKS_SIGHT;
    s.z = siege.z;
  }
  return n;
}

/**
 * While the siege works: writes the rocks into `out` for the camera to hold beside the Wayfarer, when they lie within
 * `SIEGE_REACH` of it; returns whether it did (else `out` is left empty).
 */
export function siegeFocus(
  world: Pick<World, 'siege'>,
  wayfarer: { x: number; z: number },
  out: { x: number; z: number }[],
): boolean {
  out.length = 0;
  const s = world.siege;
  if (s.stage !== SIEGE_WORKING || Math.hypot(s.x - wayfarer.x, s.z - wayfarer.z) > SIEGE_REACH) return false;
  out.push(rocks);
  rocks.x = s.x;
  rocks.z = s.z;
  return true;
}

const rocks = { x: 0, z: 0 };
