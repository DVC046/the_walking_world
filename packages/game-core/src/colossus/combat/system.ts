// The colossus's body between blows (docs/game/04-colossus.md#statistics, docs/systems/colossus.md#combat), after its
// walk in the `colossus` system: a stagger that has run out refills its stability; core energy comes back at its
// `regen` a second; after `QUIET_STEPS` with nothing hurting it, vitality recovers at `recovery` a second and each zone
// mends `MEND_PER_SECOND`, a broken zone working again once whole. Then its supports run.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import type { World } from '../../world';
import { runSupports } from '../supports/run';
import { MEND_PER_SECOND, QUIET_STEPS } from './state';

export function runColossusCombat(world: World): void {
  const c = world.colossus;
  const def = world.colossusDef;
  if (c.staggerUntil >= 0 && world.step > c.staggerUntil) {
    c.staggerUntil = -1;
    c.stability = c.maxStability;
  }
  c.energy = Math.min(c.maxEnergy, c.energy + def.coreEnergy.regen / STEPS_PER_SECOND);
  const quiet = c.hurtAt < 0 || world.step - c.hurtAt >= QUIET_STEPS;
  if (quiet && c.vitality > 0) {
    c.vitality = Math.min(c.maxVitality, c.vitality + def.recovery / STEPS_PER_SECOND);
    for (const z of c.zones) {
      if (z.integrity >= z.maxIntegrity) continue;
      z.integrity = Math.min(z.maxIntegrity, z.integrity + MEND_PER_SECOND / STEPS_PER_SECOND);
      if (z.integrity >= z.maxIntegrity) z.broken = false;
    }
  }
  runSupports(world);
}
