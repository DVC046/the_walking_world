// The siege's obstacle (card M3.A3, docs/systems/colossus.md#the-siege): on the Hollow Ravine the colossus brakes to a
// stand short of the rocks with all four feet down, opens the objective, strikes every `every` steps (none in a
// stagger) and walks on after the last; a map without an obstacle slot has no siege. The Ravine's own script played
// out: obstacle.slow.test.ts.
import { MODULE_SIZE } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { OBJECTIVE_MET, OBJECTIVE_OPEN } from '../encounter/director';
import { SAMPLE_START, sampleOptions } from '../golden/sample';
import { follower } from '../scripted';
import { createWorld } from '../world';
import { gaitOf } from './gait';
import { SIEGE_AHEAD, SIEGE_BROKEN, SIEGE_NONE, SIEGE_WORKING, STAND_OFF, siegeProgress } from './obstacle';
import { OBSTACLE, play, ravine, ravineSiege } from './obstacle.fixtures';
import { poseAt } from './path';

describe('the siege', () => {
  it('stands its rocks at the middle of the obstacle slot, the colossus a stand-off short on a footfall', () => {
    const world = createWorld(ravine('quiet_siege', 'rocks'));
    const s = world.siege;
    const slot = world.map.slots?.find((x) => x.role === 'obstacle');
    expect(slot).toBeDefined();
    expect(s.stage).toBe(SIEGE_AHEAD);
    expect(s.z).toBeCloseTo((slot?.z ?? 0) + MODULE_SIZE / 2, 6);
    expect([s.every, s.strikes]).toEqual([OBSTACLE.every, OBSTACLE.strikes]);
    const swing = gaitOf(world.colossusDef).swing;
    const stand = poseAt(world.colossusPath, s.stopAt);
    const short = Math.hypot(stand.x - s.x, stand.z - s.z);
    expect(short).toBeGreaterThanOrEqual(STAND_OFF);
    expect(short).toBeLessThan(STAND_OFF + swing);
    // Its share of the way: after the script's objective phase begins, before the next.
    const share = s.stopAt / world.colossusPath.length;
    const phases = ravineSiege.phases;
    const objective = phases.findIndex((p) => p.kind === 'objective');
    expect(share).toBeGreaterThan(phases[objective]?.at ?? 1);
    expect(share).toBeLessThan(phases[objective + 1]?.at ?? 0);
  });

  it('has none on a map without an obstacle slot, or with a script that names no obstacle', () => {
    expect(createWorld(sampleOptions('none', SAMPLE_START, 'ravine_siege')).siege.stage).toBe(SIEGE_NONE);
    expect(createWorld(ravine('causeway_crossing', 'none')).siege.stage).toBe(SIEGE_NONE);
  });

  it('stops, strikes every `every` steps of work, breaks through on the last and walks on', () => {
    const options = ravine('quiet_siege', 'quiet');
    const p = play(options, follower('quiet'), 240, 20_000);
    const s = p.world.siege;
    expect(p.began).toBeGreaterThan(0);
    expect(p.before).toBeLessThanOrEqual(s.stopAt);
    expect(p.feetDownAtStand).toBe(true);
    expect(p.worked.every((d) => d === s.stopAt)).toBe(true);
    expect(p.strikes).toEqual(
      Array.from({ length: OBSTACLE.strikes }, (_, k) => p.began + (k + 1) * OBSTACLE.every),
    );
    expect(p.broke).toBe(p.strikes.at(-1));
    expect(s.stage).toBe(SIEGE_BROKEN);
    expect(siegeProgress(s)).toBe(1);
    expect(p.world.encounter.objective).toBe(OBJECTIVE_MET);
    expect(p.world.colossus.distance).toBeGreaterThan(s.stopAt);
    expect(p.world.colossus.speed).toBeGreaterThan(0);
    // The foot set down at the stand does not land again as it walks on.
    const stoodOn =
      Math.round(s.stopAt / gaitOf(p.world.colossusDef).swing - 0.5) % p.world.colossus.feet.length;
    expect(p.footfalls[0]?.foot).not.toBe(stoodOn);
    expect(p.replayed).toBe(p.hash);
  });

  it('holds the objective open while it works, and pauses the work in a stagger', () => {
    const options = ravine('quiet_siege', 'stagger');
    let staggered = false;
    const p = play(options, follower('stagger'), 1, 20_000, (w) => {
      if (w.siege.stage !== SIEGE_WORKING) return;
      expect(w.encounter.objective).toBe(OBJECTIVE_OPEN);
      expect(siegeProgress(w.siege)).toBeLessThan(1);
      if (!staggered && w.siege.struck === 2) {
        staggered = true;
        w.colossus.staggerUntil = w.step + 99;
      }
    });
    expect(p.strikes).toHaveLength(OBSTACLE.strikes);
    expect(p.broke - p.began).toBe(OBSTACLE.strikes * OBSTACLE.every + 100);
  });

  it('gives equal hashes for equal runs', () => {
    const a = play(ravine('quiet_siege', 'same'), follower('same'), 60, 20_000);
    const b = play(ravine('quiet_siege', 'same'), follower('same'), 60, 20_000);
    expect(a.hash).toBe(b.hash);
  });
});
