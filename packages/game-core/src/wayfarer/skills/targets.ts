// The Hollow as the skills see them: the weapon's view of their table (`WeaponTargets`) and what the skills read beyond
// it. This file knows nothing of how the Hollow are kept; the table's owner (M1.A4) fills it.
import type { WeaponTargets } from '../weapon';

export interface SkillTargets extends WeaponTargets {
  /** A share 0–1 per body: how little a knockback moves it (`knockDistance`); 0 when left out. */
  readonly mass?: ArrayLike<number>;
  /** Above 0 for an elite or a breaker (they win the mark's ties); 0 when left out. */
  readonly priority?: ArrayLike<number>;
  /** Shoves body `index` by (dx, dz) m away from a blow; the table's owner spreads it over its steps. */
  shove?(index: number, dx: number, dz: number): void;
}

/** No Hollow: the skills still dash, burst at nothing and mark a place. */
export const NO_TARGETS: SkillTargets = { count: 0, x: [], z: [], radius: [], health: [] };
