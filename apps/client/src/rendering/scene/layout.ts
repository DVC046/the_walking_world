// The place the scenes off the map stand in (docs/systems/terrain.md#the-clearing): the rest, the sanctuary and the
// story, as a small map of its own in the map's legend, so the ground kit draws it as it draws the game: an old road
// running north and south past the giant, ruins fallen about it, masses of rock behind, open toward the camera.
// No three here.
import { Rng } from '@ww/shared';
import { FLOOR } from '@ww/worldgen';
import type { GroundMap } from '../map/pieces';

/** The clearing's side, in cells, and its middle: the scene's own origin stands there. */
const SIDE = 176;
export const MIDDLE = SIDE / 2;

/** What stands about it, from the middle, in m: pairs of ruin cells are walls, single ones pillars (pieces.ts). */
const RUINS: readonly (readonly [number, number])[] = [
  [-9, 9],
  [-8, 9],
  [-7, 9],
  [-10, 12],
  [-9, -8],
  [-9, -7],
  [-11, -3],
  [-10, 3],
  [-3, 17],
  [-2, 17],
  [5, -12],
  [6, -12],
  [-6, -15],
  [-14, 16],
  [-14, 17],
  [12, -9],
];
const TREES: readonly (readonly [number, number])[] = [
  [-12, 6],
  [-13, -9],
  [-7, 14],
  [-8, -13],
  [8, -15],
  [-16, 1],
  [13, 18],
];

export interface ClearingLook {
  /** The ruins and trees about the middle: left out where a scene brings its own (the Black Gate). */
  readonly strewn: boolean;
  /** How far behind the middle the rock rises, in m. */
  readonly rock: number;
}

export const CLEARING: ClearingLook = { strewn: true, rock: 20 };

/** The clearing as a map. The camera looks from +X, so the rock rises on the far side alone. */
export function clearing(id: string, look: ClearingLook = CLEARING): GroundMap {
  const rng = new Rng(`clearing/${id}`);
  const cells = new Uint8Array(SIDE * SIDE).fill(FLOOR.ash);
  const phase = rng.range(0, 6);
  const wave = (v: number) => Math.sin(v * 0.21 + phase) * 2.4 + Math.sin(v * 0.47 + phase * 2) * 1.5;
  for (let k = 0; k < SIDE; k++)
    for (let i = 0; i < SIDE; i++) {
      const x = i + 0.5 - MIDDLE;
      const z = k + 0.5 - MIDDLE;
      let f: number = FLOOR.ash;
      if (Math.abs(x - 1 - wave(z) * 0.35) < 3.4) f = FLOOR.road;
      else if (wave(x * 1.3 + 40) + wave(z * 0.8) > 4.2) f = FLOOR.drift;
      // Rock stands in separate masses, farther off the larger.
      const far = Math.hypot(x, z * 0.72);
      const mass =
        Math.sin(x * 0.17 + phase) * Math.sin(z * 0.13 - phase) + Math.sin((x - z) * 0.09 + 1.3) * 0.5;
      if (x < -6 && far > look.rock && mass + wave(x - z) * 0.05 > 0.62) f = FLOOR.cliff;
      cells[k * SIDE + i] = f;
    }
  if (look.strewn) {
    const put = (at: readonly (readonly [number, number])[], f: number) => {
      for (const [x, z] of at) cells[(z + MIDDLE) * SIDE + x + MIDDLE] = f;
    };
    put(RUINS, FLOOR.ruin);
    put(TREES, FLOOR.tree);
  }
  return { id: `clearing_${id}`, width: SIDE, height: SIDE, cells };
}
