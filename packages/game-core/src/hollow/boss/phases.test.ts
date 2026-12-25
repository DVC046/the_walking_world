// A boss's phases (card M3.A4b, docs/systems/boss.md#phases): below a phase's share it roars, standing and starting
// nothing for the phase's roar, and calls its adds; one phase at a time, each after the last one's roar; never while
// an attack of its own runs. The design's numbers under test ids.
import { describe, expect, it } from 'vitest';
import { hashWorld } from '../../hash';
import { runSteps, step } from '../../step';
import type { World } from '../../world';
import { place, TEST_HOLLOWLING } from '../fixtures';
import { bossWorld, eastFoot, still, TEST_MAW } from './fixtures';

const FIRST = TEST_MAW.phases?.[0] ?? { roar: 0, adds: [] };
const SECOND = TEST_MAW.phases?.[1] ?? { roar: 0, adds: [] };

/** A Maw beside the east front foot, within its maul's reach. */
function atFoot(world: World): number {
  const foot = eastFoot(world);
  return place(world, TEST_MAW.id, foot.x + foot.radius + TEST_MAW.radius + 0.5, foot.z);
}

/** Steps `n` times, collecting the events of the types asked for with the step they came in. */
function collect(world: World, n: number, types: string[]) {
  const seen: { type: string; step: number; subject?: number; amount?: number; ref?: string }[] = [];
  for (let s = 0; s < n; s++) {
    const at = world.step;
    step(world, still());
    for (const e of world.events) if (types.includes(e.type)) seen.push({ ...e, step: at });
  }
  return seen;
}

describe("a boss's phases", () => {
  it('roars below 60 %: it stands and starts nothing for its roar, calls its adds, then fights again', () => {
    const world = bossWorld('roar');
    const i = atFoot(world);
    const t = world.hollow.table;
    // South of the giant, so its adds find places on the strip at their distance from the Wayfarer.
    world.wayfarer.x = 3;
    world.wayfarer.z = 1;
    t.health[i] = TEST_MAW.health * 0.5;
    const roared = collect(world, 1, ['boss_roared', 'hollow_spawned', 'warned']);
    expect(world.hollow.boss.phase[i]).toBe(0);
    expect(roared.filter((e) => e.type === 'boss_roared')).toEqual([
      expect.objectContaining({ subject: i, amount: 0 }),
    ]);
    const adds = roared.filter((e) => e.type === 'hollow_spawned');
    expect(adds.map((e) => e.ref)).toEqual(
      FIRST.adds.flatMap((a) => Array(a.count).fill(TEST_HOLLOWLING.id)),
    );
    expect(roared.some((e) => e.type === 'warned')).toBe(false);

    const at = { x: t.x[i], z: t.z[i] };
    const during = collect(world, FIRST.roar - 1, ['warned', 'boss_roared']);
    expect(during.filter((e) => e.ref === TEST_MAW.id || e.type === 'boss_roared')).toEqual([]);
    expect({ x: t.x[i], z: t.z[i] }).toEqual(at);
    // Its roar over, it mauls the foot it stands at.
    const after = collect(world, 2, ['warned']);
    expect(after.some((e) => e.ref === TEST_MAW.id)).toBe(true);
  });

  it('moves one phase at a time: fallen below 30 % at once, it roars into each in turn', () => {
    const world = bossWorld('turns');
    const i = place(world, TEST_MAW.id, world.colossus.x, world.colossus.z + 12);
    const t = world.hollow.table;
    t.health[i] = TEST_MAW.health * 0.2;
    const roars = collect(world, FIRST.roar + SECOND.roar + 4, ['boss_roared']);
    expect(roars.map((e) => e.amount)).toEqual([0, 1]);
    expect((roars[1]?.step ?? 0) - (roars[0]?.step ?? 0)).toBe(FIRST.roar);
    expect(world.hollow.boss.phase[i]).toBe(1);
  });

  it("never starts a phase mid-attack: fallen below 60 % in a maul's warning, it roars after the strike", () => {
    const world = bossWorld('mid');
    const i = atFoot(world);
    const t = world.hollow.table;
    const started = collect(world, 1, ['warned']).find((e) => e.ref === TEST_MAW.id);
    expect(started).toBeDefined();
    runSteps(world, 10, still);
    t.health[i] = TEST_MAW.health * 0.5;
    const seen = collect(world, 200, ['zone_hit', 'boss_roared']);
    expect(seen.map((e) => e.type)).toEqual(['zone_hit', 'boss_roared']);
    // After the strike and the rest that ends its attack.
    expect(seen[1]?.step).toBeGreaterThan(seen[0]?.step ?? 0);
  });

  it('hashes equal runs alike', () => {
    const play = () => {
      const world = bossWorld('phases-hash');
      const i = atFoot(world);
      world.hollow.table.health[i] = TEST_MAW.health * 0.2;
      runSteps(world, 600, still);
      return hashWorld(world);
    };
    expect(play()).toBe(play());
  });
});
