// Worldgen's map is the simulation's map (card M0.A2): a `WalkMap` is a `SimMap` as it is, and a world starts on one.
import { MapModule } from '@ww/shared/schemas';
import { assembleLayout, type WalkMap } from '@ww/worldgen';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { testOptions } from './fixtures';
import { createWorld, type SimMap } from './world';

/** A plain straight road, open n and s: enough to build a map without the content. */
function road(role: 'start' | 'road'): MapModule {
  const edge = `${'#'.repeat(8)}${'='.repeat(8)}${'#'.repeat(8)}`;
  const inner = `####${'.'.repeat(4)}${'='.repeat(8)}${'.'.repeat(4)}####`;
  return MapModule.parse({
    id: `test_${role}`,
    region: 'test_region',
    kind: 'route',
    role,
    doors: ['n', 's'],
    cells: Array.from({ length: 24 }, (_, y) => (y === 0 || y === 23 ? edge : inner)),
    route: [
      [12, 24],
      [12, 0],
    ],
  });
}

describe('a worldgen map', () => {
  it('is a SimMap', () => {
    expectTypeOf<WalkMap>().toMatchTypeOf<SimMap>();
  });

  it('starts a world', () => {
    const placements = [road('start'), road('road')].map((module) => ({ module, mirrored: false }));
    const { map, problems } = assembleLayout(
      { id: 'test_strip', slots: placements, sides: [] },
      {
        wayfarer: { radius: 0.4, speed: 5 },
        colossus: {
          wake: { radius: 14 },
          feet: [
            { x: -2, z: 0, radius: 1 },
            { x: 2, z: 0, radius: 1 },
          ],
        },
      },
    );
    expect(problems).toEqual([]);
    if (!map) throw new Error('no map');
    const world = createWorld({ ...testOptions(), map });
    expect(world.map.route).toEqual([
      { x: 12, z: 0 },
      { x: 12, z: 24 },
      { x: 12, z: 48 },
    ]);
    expect(world.wayfarer.x).toBe(map.start.x);
  });
});
