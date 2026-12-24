// The encounter runner and the director (docs/systems/hollow.md#the-director): phases start in order at their share of
// the route, nothing enters closer than `MIN_SPAWN_DISTANCE` to the Wayfarer or inside a wall, the cap holds, groups
// come from their edge; on the game's causeway with its own encounter and on `TEST_MAP`, which has no spawn spots.
import { Rng } from '@ww/shared';
import { MIN_SPAWN_DISTANCE } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { sampleOptions } from '../golden/sample';
import { hollowWorld, TEST_HUNTER, TEST_WAVES } from '../hollow/fixtures';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { overlapsBlocked } from '../move/collide';
import { random } from '../scripted';
import { step } from '../step';
import { createWorld, type World } from '../world';
import { onEdge } from './director';

interface Watch {
  spawns: number;
  phases: number[];
  mostAlive: number;
}

/** Steps `world`, checking every spawn and the cap as it goes. */
function watch(world: World, steps: number, play: (world: World) => InputFrame): Watch {
  const t = world.hollow.table;
  const cap = world.encounter.def?.cap ?? 0;
  const seen: Watch = { spawns: 0, phases: [], mostAlive: 0 };
  for (let s = 0; s < steps && !world.ended; s++) {
    step(world, play(world));
    for (const e of world.events) {
      if (e.type === 'phase') seen.phases.push(e.subject ?? -1);
      if (e.type !== 'hollow_spawned') continue;
      seen.spawns++;
      const w = world.wayfarer;
      expect(Math.hypot(e.x - w.x, e.z - w.z)).toBeGreaterThanOrEqual(MIN_SPAWN_DISTANCE);
      expect(overlapsBlocked(world.map, e.x, e.z, t.radius[e.subject ?? 0] ?? 0)).toBe(false);
    }
    let used = 0;
    for (let i = 0; i < t.count; i++) used += t.used[i] ?? 0;
    expect(used).toBe(t.alive);
    expect(t.alive).toBeLessThanOrEqual(cap);
    seen.mostAlive = Math.max(seen.mostAlive, t.alive);
  }
  return seen;
}

/** A restless player: a new stick now and then (the random player without buttons, so no skill moves it). */
function restless(seed: string): (world: World) => InputFrame {
  const rng = new Rng(seed);
  let frame: InputFrame = NEUTRAL_FRAME;
  return () => {
    if (rng.chance(0.03)) frame = { ...NEUTRAL_FRAME, x: rng.int(-127, 127), y: rng.int(-127, 127) };
    return frame;
  };
}

describe('the director', () => {
  it('on the causeway: phases in order, nothing near the Wayfarer or in a wall, the cap holds', () => {
    for (const seed of ['d1', 'd2', 'd3']) {
      const world = createWorld(
        sampleOptions(seed, { wayfarer: 'wayfarer', colossus: 'last_pilgrim' }, 'causeway_crossing'),
      );
      const def = world.encounter.def;
      expect(def).not.toBeNull();
      const seen = watch(world, 12_000, random(seed));
      expect(seen.spawns).toBeGreaterThan(20);
      // Every phase the colossus walked into, once and in order.
      expect(seen.phases).toEqual(seen.phases.map((_, k) => k));
      expect(seen.phases.length).toBe(
        def?.phases.filter((p) => p.at <= world.colossus.distance / world.colossusPath.length).length,
      );
    }
  });

  it('on a map without spawn spots: a ring round the colossus, the same floors', () => {
    for (const seed of ['r1', 'r2', 'r3', 'r4']) {
      const world = hollowWorld(seed, TEST_WAVES);
      const seen = watch(world, 6000, restless(seed));
      expect(seen.spawns).toBeGreaterThan(10);
      expect(seen.mostAlive).toBe(TEST_WAVES.cap);
    }
  });

  it('groups enter on their edge of the colossus’s way', () => {
    expect(onEdge('ahead', 0)).toBe(true);
    expect(onEdge('ahead', 90)).toBe(false);
    expect(onEdge('behind', 180)).toBe(true);
    expect(onEdge('behind', -170)).toBe(true);
    expect(onEdge('right', 90)).toBe(true);
    expect(onEdge('right', -90)).toBe(false);
    expect(onEdge('left', -90)).toBe(true);
    expect(onEdge('sides', 90) && onEdge('sides', -90)).toBe(true);
    expect(onEdge('sides', 0)).toBe(false);

    const world = hollowWorld('edges', TEST_WAVES);
    const c = world.colossus;
    let checked = 0;
    for (let s = 0; s < 3000; s++) {
      step(world, NEUTRAL_FRAME);
      for (const e of world.events) {
        if (e.type !== 'hollow_spawned' || e.ref !== TEST_HUNTER.id) continue;
        // The hunters come from ahead: on a ring round the colossus, within 60° of its heading.
        const along = (e.x - c.x) * Math.sin(c.heading) + (e.z - c.z) * Math.cos(c.heading);
        expect(along).toBeGreaterThan(0);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
