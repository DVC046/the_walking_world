// A thousand seeds of every map whose roles all have modules pass every check (M2.A6, docs/systems/worldgen.md#checks):
// the route clear for the colossus, the whole map and every site in the Wayfarer's reach, the start safe. Retries are
// allowed here (the fast `seeds.test.ts` expects none for 100 seeds) but never the fixed layout's fallback.
import { COLOSSI, MAPS, MODULES, WAYFARERS } from '@ww/game-data';
import type { MapModule } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { assembleMap } from './index';

const bodies = {
  wayfarer: WAYFARERS[0] as (typeof WAYFARERS)[number],
  colossus: COLOSSI[0] as (typeof COLOSSI)[number],
};
const SEEDS = 1000;
const ROLES: readonly MapModule['role'][] = ['canyon', 'pocket', 'clearing'];
const complete = MAPS.filter((map) =>
  [...map.slots, ...ROLES].every((r) => MODULES.some((m) => m.region === map.region && m.role === r)),
);

describe('a thousand seeds of every map', () => {
  for (const map of complete)
    it(`${map.id}: ${SEEDS} seeds pass the checks`, { timeout: 600_000 }, () => {
      const failed: string[] = [];
      let retried = 0;
      for (let seed = 0; seed < SEEDS; seed++) {
        const built = assembleMap({ map, modules: MODULES, seed: `slow/${seed}`, ...bodies });
        if (!built.map || built.problems.length || built.fixed)
          failed.push(`seed ${seed}: ${[...built.retried, ...built.problems].join('; ')}`);
        else expect(built.map.sites).toHaveLength(map.sites.length);
        if (built.tries > 1) retried++;
      }
      expect(failed).toEqual([]);
      expect(retried, 'seeds that needed a retry').toBeLessThanOrEqual(SEEDS / 100);
    });
});
