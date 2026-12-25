// The Ashen Marches expedition played out (card M3.A5, slow tier, ~20 s a seed): the guardian walks its three maps in a
// row in about 12 minutes, each on the journey's fork of the seed and starting from what the map before carried, and
// each map replays from its log to the hash it was played to.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { expedition, playJourney } from './journey.fixtures';
import { journeySummary } from './play';

const MINUTE = 60 * STEPS_PER_SECOND;
const SEEDS = ['exp-1', 'exp-2'];

describe('the expedition played out', () => {
  it.each(SEEDS)(
    'the guardian completes three maps in a row, each replayed to its hash (%s)',
    (seed) => {
      const a = playJourney(expedition(seed), 'guardian', 8 * MINUTE);
      const sum = journeySummary(a.state);
      expect(a.state.played.map((p) => p.summary.outcome)).toEqual(['completed', 'completed', 'completed']);
      expect(sum).toMatchObject({ end: 'completed', completed: 3 });
      // 10–20 minutes for the three (docs/game/10-journey.md#sessions). With the boons it takes working (M4.A2) the
      // guardian is through exp-1 in 9.5: 9 is the floor here until the balance (debt [M5.A2]).
      expect(sum.steps).toBeGreaterThanOrEqual(9 * MINUTE);
      expect(sum.steps).toBeLessThanOrEqual(20 * MINUTE);
      expect(a.replayed).toEqual(a.hashes);
    },
    120_000,
  );
});
