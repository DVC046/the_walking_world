// The Hollow Ravine's siege played out with its own script (card M3.A3, slow tier, ~15 s): a guardian who hunts the
// pursuers sees the colossus through the siege, the legs whole while it lasts, and it walks on; a careless Wayfarer
// who leaves the Ravagers to the legs loses them. Each run replays to its hash.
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
    // Whole through the siege. After it, on siege-1 with the boons it took (M4.A2), the Ravagers left over break the
    // legs 524 steps into the walk on: debt [M5.A2].
    expect(p.zoneBroken ? p.zoneBrokenAt > p.broke : true).toBe(true);
    expect(p.replayed).toBe(p.hash);
  });

  it.each(SEEDS)('a careless Wayfarer loses a zone to the siege (%s)', (seed) => {
    const p = play(ravine('ravine_siege', seed), PLAYERS.careless(seed), 600, 20_000);
    expect(p.zoneBroken).toBe(true);
    expect(p.world.siege.stage).toBe(SIEGE_BROKEN);
    expect(p.replayed).toBe(p.hash);
  });
});
