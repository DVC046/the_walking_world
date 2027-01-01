// Dust and smoke (docs/systems/effects.md#dust): one pool of soft puffs for everything that raises them (the giant's
// footfalls, its blows, a dash, a body falling to ash), drawn in one batch by `SmokeField.tsx`. No three here.
import { ParticlePool } from './pool';

export const PUFFS = 160;

/** What a puff is made of. */
export const DUST = 0;
export const GLOOM = 1;

/** The live puffs, with each one's stuff and how thick it is at most. */
export const smoke = {
  pool: new ParticlePool(PUFFS),
  stuff: new Float32Array(PUFFS),
  thick: new Float32Array(PUFFS),
};

/** Raises a puff at (x, y, z), `size` m across its half, drifting at (vx, vy, vz) m/s for `life` s. */
export function puff(
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  life: number,
  size: number,
  thick = 0.5,
  stuff: number = DUST,
): void {
  const i = smoke.pool.spawn(x, y, z, vx, vy, vz, life, size);
  smoke.stuff[i] = stuff;
  smoke.thick[i] = thick;
}

/** How large a puff is (a share of its size) and how thick, `done` of the way through its life. */
export function puffAt(done: number): { grown: number; thin: number } {
  const open = 1 - (1 - done) ** 3;
  return { grown: 0.45 + 0.9 * open, thin: Math.min(1, done * 9) * (1 - done) ** 1.5 };
}
