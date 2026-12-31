// The material showcase as data (`/?stage`, card M0.C1's proof): a field of boxes, each slot of the library
// in its own instanced batch, round a 14 m block (the colossus's height) with a core of light, and a ring
// kept clear where a stand-in Wayfarer walks. Metres; no three here.

import { Rng } from '@ww/shared';
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import { YAW } from '../camera/framing';

export const BLOCK = { width: 7, height: 14, depth: 12 } as const;
/** The stand-in Wayfarer walks this circle round the block, at this pace in m/s. */
export const WALK_RADIUS = 11;
export const WALK_SPEED = 1.4;
/** The field's half-size and its grid, in m. */
export const FIELD = 26;
const CELL = 2.4;

export interface FieldBox {
  slot: MaterialSlot;
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  turn: number;
}

/** The boxes, from a named fork: every slot gets some, none stands on the block or the Wayfarer's ring. */
export function fieldBoxes(seed = 'stage'): FieldBox[] {
  const rng = new Rng(seed).fork('field');
  const boxes: FieldBox[] = [];
  let next = 0;
  for (let x = -FIELD; x <= FIELD; x += CELL) {
    for (let z = -FIELD; z <= FIELD; z += CELL) {
      const r = Math.hypot(x, z);
      const onBlock = Math.abs(x) < BLOCK.width / 2 + 2.5 && Math.abs(z) < BLOCK.depth / 2 + 2.5;
      if (onBlock || Math.abs(r - WALK_RADIUS) < 2.6 || !rng.chance(0.45)) continue;
      boxes.push({
        slot: MATERIAL_SLOTS[next++ % MATERIAL_SLOTS.length] as MaterialSlot,
        x: x + rng.range(-0.5, 0.5),
        z: z + rng.range(-0.5, 0.5),
        width: rng.range(0.7, 1.6),
        height: rng.range(0.4, 3),
        depth: rng.range(0.7, 1.6),
        turn: rng.range(0, Math.PI),
      });
    }
  }
  return boxes;
}

/** The walk starts on the camera's side of the block, in view (the camera's direction on the ground). */
const WALK_START = Math.atan2(Math.cos(YAW), Math.sin(YAW));

/**
 * Where the imported reworks stand (card M5.C10): `n` spots 1.6 m apart just inside the walk, ahead of where it
 * starts, so the first frames see them.
 */
export function reworkSpots(n: number): { x: number; z: number }[] {
  const r = WALK_RADIUS - 1.6;
  return Array.from({ length: n }, (_, i) => {
    const a = WALK_START + (0.6 + 1.6 * i) / r;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  });
}

/** Where the stand-in Wayfarer is after `t` seconds. */
export function walkerAt(t: number): { x: number; z: number } {
  const a = (t * WALK_SPEED) / WALK_RADIUS + WALK_START;
  return { x: Math.cos(a) * WALK_RADIUS, z: Math.sin(a) * WALK_RADIUS };
}
