// The Hollow's tests: test enemies with the design's numbers (docs/game/08-enemies.md#the-mvps-hollow) under test ids,
// encounters naming them, and a world on `TEST_MAP` holding them. Not exported from the package (ADR 0013: test ids).
import type { Encounter, Enemy } from '@ww/shared/schemas';
import { TEST_CONTENT, testOptions } from '../fixtures';
import { createWorld, type SimMap, type World } from '../world';
import { addHollow } from './table';

/** A Hollowling: swarms, goes for the legs, bites the Wayfarer within 8 m. */
export const TEST_HOLLOWLING: Enemy = {
  id: 'test_hollowling',
  name: 'enemy.test_hollowling.name',
  hint: 'enemy.test_hollowling.hint',
  role: 'swarm',
  rank: 'common',
  health: 18,
  speed: 4.2,
  drift: 0.7,
  radius: 0.35,
  mass: 0.1,
  targets: { prefer: 'colossus', aggro: 8, zone: 'legs', outsideWakeOnly: false },
  behaviours: [{ kind: 'swarm', spacing: 0.9 }, { kind: 'chase' }],
  attacks: [
    {
      kind: 'bite',
      damage: 6,
      colossusDamage: 2,
      warn: 30,
      reach: 0.6,
      lunge: 0.8,
      knockback: 0.8,
      cooldown: 60,
    },
  ],
  drops: { fragments: 1, table: [] },
  asset: 'test_hollowling',
};

/** One that only hunts the Wayfarer, never falls and bites for nothing: a body to watch move. */
export const TEST_HUNTER: Enemy = {
  ...TEST_HOLLOWLING,
  id: 'test_hunter',
  health: 50_000,
  targets: { prefer: 'wayfarer', aggro: 8, outsideWakeOnly: false },
  attacks: [
    {
      kind: 'bite',
      damage: 0,
      colossusDamage: 0,
      warn: 30,
      reach: 0.6,
      lunge: 0.8,
      knockback: 0.8,
      cooldown: 60,
    },
  ],
};

/** A chaser that goes straight for the Wayfarer (no swarm). */
export const TEST_CHASER: Enemy = { ...TEST_HUNTER, id: 'test_chaser', behaviours: [{ kind: 'chase' }] };

/** Quiet to the end of the route: it names the test enemies so the table holds them, and sends none. */
export const TEST_QUIET: Encounter = {
  id: 'test_quiet',
  name: 'encounter.test_quiet.name',
  hint: 'encounter.test_quiet.hint',
  variation: 'exploration',
  cap: 40,
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    {
      at: 1,
      kind: 'wave',
      groups: [
        { enemy: TEST_HOLLOWLING.id, count: 1, edge: 'any' },
        { enemy: TEST_HUNTER.id, count: 1, edge: 'any' },
        { enemy: TEST_CHASER.id, count: 1, edge: 'any' },
      ],
    },
  ],
};

/** Waves from every edge, more than the cap allows. */
export const TEST_WAVES: Encounter = {
  id: 'test_waves',
  name: 'encounter.test_waves.name',
  hint: 'encounter.test_waves.hint',
  variation: 'pursuit',
  cap: 12,
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    { at: 0.02, kind: 'wave', groups: [{ enemy: TEST_HOLLOWLING.id, count: 6, edge: 'behind', every: 240 }] },
    {
      at: 0.2,
      kind: 'wave',
      groups: [
        { enemy: TEST_HOLLOWLING.id, count: 8, edge: 'sides', every: 120 },
        { enemy: TEST_HUNTER.id, count: 2, edge: 'ahead', every: 300 },
      ],
    },
    { at: 0.6, kind: 'wave', groups: [{ enemy: TEST_HOLLOWLING.id, count: 10, edge: 'any', every: 90 }] },
  ],
};

export const HOLLOW_CONTENT = {
  ...TEST_CONTENT,
  enemies: {
    [TEST_HOLLOWLING.id]: TEST_HOLLOWLING,
    [TEST_HUNTER.id]: TEST_HUNTER,
    [TEST_CHASER.id]: TEST_CHASER,
  },
  encounters: { [TEST_QUIET.id]: TEST_QUIET, [TEST_WAVES.id]: TEST_WAVES },
};

/** A world on `TEST_MAP` (or another map) running an encounter. */
export function hollowWorld(seed: string | number, encounter: Encounter = TEST_QUIET, map?: SimMap): World {
  const options = testOptions(seed);
  return createWorld({
    ...options,
    map: { ...(map ?? options.map), encounter: encounter.id },
    content: HOLLOW_CONTENT,
  });
}

/** Puts a body of the enemy `id` at (x, z); returns its slot. */
export function place(world: World, id: string, x: number, z: number): number {
  const t = world.hollow.table;
  const kind = t.defs.findIndex((d) => d.id === id);
  const i = addHollow(t, kind, x, z, 0);
  if (i < 0) throw new Error(`place: no room or no kind ${id}`);
  return i;
}
