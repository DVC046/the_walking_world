// The Hollow Ravine's siege played out with its own script (card M3.A3, slow tier, ~15 s): a guardian who hunts the
// pursuers sees the colossus through the siege, the legs whole while it lasts, and it walks on; a careless Wayfarer
// who leaves the Ravagers to the legs loses them soon after. Each run replays to its hash.
import { describe, expect, it } from 'vitest';
import { OBJECTIVE_MET } from '../encounter/director';
import { PLAYERS } from '../golden/sample';
import { SIEGE_BROKEN } from './obstacle';
import { play, ravine } from './obstacle.fixtures';

describe('the Ravine siege played out', () => {
  const SEEDS = ['siege-1', 'siege-2'];

  it.each(SEEDS)('a guardian sees the colossus through, the legs whole: it walks on (%s)', (seed) => {
    const p = play(ravine('ravine_siege', seed), PLAYERS.guardian(seed), 600, 20_000);
    expect(p.world.siege.stage).toBe(SIEGE_BROKEN);
    expect(p.world.colossus.distance).toBeGreaterThan(p.world.siege.stopAt + 2);
    expect(p.world.encounter.objective).toBe(OBJECTIVE_MET);
    // Whole through the siege and the walk on (the legs' 1,000 since M5.A2).
    expect(p.zoneBroken).toBe(false);
    expect(p.replayed).toBe(p.hash);
  });

  it.each(SEEDS)('a careless Wayfarer loses a zone to the siege (%s)', (seed) => {
    // The siege's Ravagers, left to the legs, break them about 20 s after the stone falls (M5.A2).
    const p = play(ravine('ravine_siege', seed), PLAYERS.careless(seed), 1_800, 20_000);
    expect(p.zoneBroken).toBe(true);
    expect(p.world.siege.stage).toBe(SIEGE_BROKEN);
    expect(p.replayed).toBe(p.hash);
  });
});
