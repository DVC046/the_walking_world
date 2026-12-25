// Fairness over thousands of seeds (card M3.A6, docs/game/07-fairness.md, docs/systems/worldgen.md#checks): 5,000 seeds
// of every map whose roles all have modules pass every check, the route clear for the colossus's stance on each
// segment, the whole map and every site in the Wayfarer's reach, every site left in 45 s, the start safe and in the
// Wake, the first groups able to come from either side. Retries are allowed here (the fast `seeds.test.ts` expects
// none for 100 seeds), at most 1 % of the seeds, never the fixed layout's fallback. The feet on the walked (rounded)
// path are game-core's `fairness.slow.test.ts`.
import { COLOSSI, MAPS, MODULES, WAYFARERS } from '@ww/game-data';
import type { MapModule } from '@ww/shared/schemas';
import { MAX_SITE_RETURN } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { assembleMap, reachFrom, siteWalks } from './index';

const bodies = {
  wayfarer: WAYFARERS[0] as (typeof WAYFARERS)[number],
  colossus: COLOSSI[0] as (typeof COLOSSI)[number],
};
const SEEDS = 5000;
const ROLES: readonly MapModule['role'][] = ['canyon', 'pocket', 'clearing'];
const complete = MAPS.filter((map) =>
  [...map.slots, ...ROLES].every((r) => MODULES.some((m) => m.region === map.region && m.role === r)),
);

describe('fairness over thousands of seeds: the maps', () => {
  it('has every map of the data to check', () => {
    expect(complete.map((m) => m.id)).toEqual(MAPS.filter((m) => m.available).map((m) => m.id));
  });

  for (const map of complete)
    it(`${map.id}: ${SEEDS} seeds pass every check`, { timeout: 1_200_000 }, () => {
      const failed: string[] = [];
      let retried = 0;
      for (let seed = 0; seed < SEEDS; seed++) {
        const built = assembleMap({ map, modules: MODULES, seed: `fair/${seed}`, ...bodies });
        if (!built.map || built.problems.length || built.fixed) {
          failed.push(`seed ${seed}: ${[...built.retried, ...built.problems].join('; ')}`);
          continue;
        }
        expect(built.map.sites).toHaveLength(map.sites.length);
        if (built.tries > 1) retried++;
        if (seed % 50 === 0) {
          // Sampled: the walks out to the sites are finite and within the return (the check holds the limit).
          const walks = siteWalks(built.map, reachFrom(built.map, built.map.start, bodies.wayfarer.radius));
          for (const d of walks) expect(d).toBeLessThanOrEqual((MAX_SITE_RETURN * bodies.wayfarer.speed) / 2);
        }
      }
      expect(failed).toEqual([]);
      expect(retried, 'seeds that needed a retry').toBeLessThanOrEqual(SEEDS / 100);
    });
});
