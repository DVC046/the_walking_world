// The gait (ADR 0016, docs/systems/colossus.md#the-gait): a lateral sequence walk keyed to the distance walked, never
// to time, so the feet stand still when the body does. A stride is two steps (`stepLength`); in a stride every foot
// lands once, in the data's order, a step apart for each left-right pair (hind left, fore left, hind right, fore
// right: a footfall every half step). One foot is in the air at a time (each swings for 1/n of the stride) and lands
// where it stands square under the body at the middle of its stance.
import type { Vec2 } from '@ww/shared';
import type { Colossus } from '@ww/shared/schemas';
import type { FootState } from '../world';
import { type Path, type Pose, placeAt, poseAt } from './path';

export interface Gait {
  /** The feet. */
  readonly count: number;
  /** The body's way in one cycle of the gait (two steps), in m. */
  readonly stride: number;
  /** The way the body walks while one foot is in the air, and while it stands. */
  readonly swing: number;
  readonly stance: number;
}

export function gaitOf(def: Pick<Colossus, 'stepLength' | 'feet'>): Gait {
  const count = def.feet.length;
  const stride = 2 * def.stepLength;
  const swing = stride / count;
  return { count, stride, swing, stance: stride - swing };
}

/**
 * The distance at which foot `i` last landed, at or before `distance`. Foot `i` lands at (i + ½) / count of the
 * stride: no foot lands at the start, and the first foot is in the air there.
 */
export function lastLanding(gait: Gait, i: number, distance: number): number {
  const first = (gait.stride * (i + 0.5)) / gait.count;
  return first + Math.floor((distance - first) / gait.stride) * gait.stride;
}

/** Foot `i`'s place in its swing at `distance`: 0 as it leaves the ground, 1 as it lands; null while it stands. */
export function swingAt(gait: Gait, i: number, distance: number): number | null {
  const into = distance - lastLanding(gait, i, distance);
  return into > gait.stance ? (into - gait.stance) / gait.swing : null;
}

const pose: Pose = { x: 0, z: 0, heading: 0 };
const spot: Vec2 = { x: 0, z: 0 };

/** Where a foot landing at `landing` stands: its place in the body at the pose of its mid-stance. */
function plant(path: Path, gait: Gait, foot: Vec2, landing: number): Vec2 {
  return placeAt(poseAt(path, landing + gait.stance / 2, pose), foot.x, foot.z, spot);
}

/**
 * Sets every foot for the body `distance` m along the path: where it stands, or, in the air, where it left the ground
 * (`x`, `z`) and where it will land (`tx`, `tz`). `settled`: the walk is over and a foot in the air has landed where it
 * was going.
 */
export function placeFeet(
  path: Path,
  def: Pick<Colossus, 'stepLength' | 'feet'>,
  distance: number,
  settled: boolean,
  feet: FootState[],
): void {
  const gait = gaitOf(def);
  def.feet.forEach((foot, i) => {
    const last = lastLanding(gait, i, distance);
    const air = distance - last > gait.stance;
    const state = feet[i] ?? { x: 0, z: 0, tx: 0, tz: 0, air: false };
    feet[i] = state;
    const from = plant(path, gait, foot, last);
    state.x = from.x;
    state.z = from.z;
    if (air) {
      const to = plant(path, gait, foot, last + gait.stride);
      state.tx = to.x;
      state.tz = to.z;
      if (settled) {
        state.x = to.x;
        state.z = to.z;
      }
    } else {
      state.tx = from.x;
      state.tz = from.z;
    }
    state.air = air && !settled;
  });
}
