// The title's diorama as data: the ash plain, the builders' broken pillars along the old road, and the embers
// drifting up in the dusk. No three here, so it is tested without a renderer. Metres; the colossus walks at
// the centre toward +Z, the Wayfarer stands at `WAYFARER`.
import { Rng, TAU } from '@ww/shared';

/** The plain's radius in m. */
export const PLAIN = 24;
/** Kept free round the colossus's feet (it is about 9 m long and 5 m wide). */
export const COLOSSUS_CLEARANCE = 7;
/** Where the Wayfarer stands: ahead and to the left of the colossus, small against it. */
export const WAYFARER = { x: -4.5, z: 6.5 } as const;

export interface Pillar {
  x: number;
  z: number;
  /** Height in m; a broken one is short. */
  height: number;
  width: number;
  turn: number;
  /** Fallen on its side. */
  fallen: boolean;
}

export interface Ember {
  x: number;
  y: number;
  z: number;
  phase: number;
}

/** Pillars of the old road in two rows, some fallen, none in the colossus's way or the camera's. */
export function pillars(): Pillar[] {
  const rng = new Rng('title').fork('pillars');
  return Array.from({ length: 12 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const along = -18 + Math.floor(i / 2) * 6 + (rng.next() - 0.5) * 2;
    return {
      x: side * (COLOSSUS_CLEARANCE + 2 + rng.next() * 3),
      z: along,
      height: 1.5 + rng.next() * 4.5,
      width: 0.8 + rng.next() * 0.5,
      turn: rng.next() * TAU,
      fallen: rng.next() < 0.3,
    };
  }).filter((p) => Math.hypot(p.x, p.z) < PLAIN - 2);
}

/** Embers rising from the ash. */
export function embers(): Ember[] {
  const rng = new Rng('title').fork('embers');
  return Array.from({ length: 40 }, () => {
    const angle = rng.next() * TAU;
    const r = 2 + rng.next() * (PLAIN - 6);
    return {
      x: Math.cos(angle) * r,
      y: 0.5 + rng.next() * 9,
      z: Math.sin(angle) * r,
      phase: rng.next() * TAU,
    };
  });
}
