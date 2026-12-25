// The causeway played to its end (card M1.A6, docs/systems/journey.md#the-end-of-a-map): a guardian who keeps inside the
// Wake and hunts the Ravagers crosses it to success with the legs whole; a careless player who ignores them loses the legs;
// each run replays to the hash it was played to. Scripted players from golden/sample.ts, the game's own content.
import { describe, expect, it } from 'vitest';
import { PLAYERS, sampleOptions } from '../golden/sample';
import { hashWorld } from '../hash';
import { createLog, recordFrame } from '../log';
import { run } from '../run';
import { step } from '../step';
import { createWorld } from '../world';

const START = { wayfarer: 'wayfarer', colossus: 'last_pilgrim' } as const;
const SEEDS = ['cross-1', 'cross-2'];
/** Ten minutes: the causeway ends in under three. */
const LIMIT = 36_000;

function play(who: 'guardian' | 'careless', seed: string) {
  const options = sampleOptions(seed, START, 'causeway_crossing');
  const world = createWorld(options);
  const player = PLAYERS[who](seed);
  const log = createLog();
  const wake = world.colossusDef.wake.radius;
  let outside = 0;
  let legsBroken = false;
  while (world.step < LIMIT && !world.ended) {
    const frame = player(world);
    recordFrame(log, frame);
    step(world, frame);
    const w = world.wayfarer;
    const c = world.colossus;
    if ((w.x - c.x) ** 2 + (w.z - c.z) ** 2 > wake * wake) outside++;
    if (world.events.some((e) => e.type === 'zone_broken' && e.ref === 'legs')) legsBroken = true;
  }
  return { world, outside, legsBroken, replayed: run({ ...options, log }).hash };
}

describe('the causeway to its end', () => {
  it.each(SEEDS)('a guardian crosses it to success, inside the Wake, the legs whole (%s)', (seed) => {
    const { world, outside, legsBroken, replayed } = play('guardian', seed);
    expect(world.objective.summary).toMatchObject({ outcome: 'completed', lifted: 0, zonesBroken: 0 });
    // At the Wake's edge at worst: on cross-1 at the slower pace (M5.A2) it stands pinned 82 steps just past it.
    expect(outside).toBeLessThan(world.step / 100);
    expect(legsBroken).toBe(false);
    expect(world.objective.summary?.defeated).toBeGreaterThan(50);
    expect(replayed).toBe(hashWorld(world));
  });

  it.each(SEEDS)('a careless player who ignores the Ravagers loses the legs (%s)', (seed) => {
    const { world, legsBroken, replayed } = play('careless', seed);
    expect(legsBroken).toBe(true);
    expect(world.objective.summary?.zonesBroken).toBeGreaterThanOrEqual(1);
    expect(replayed).toBe(hashWorld(world));
  });
});
