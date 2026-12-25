// A boss's arena and the map's objective (card M3.A4b, docs/systems/journey.md#the-boss): on the Black Gate the
// colossus stands at the arena's middle on a footfall while the Maw lives, the encounter's clock running; the Maw's
// fall releases it and it walks on to the gate, where the map is completed. A map without an arena is not completed
// by arriving while its boss lives. A script without a boss has no arena. Equal runs hash alike.
import type { Encounter } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { bossBeaten } from '../encounter/director';
import { testOptions } from '../fixtures';
import { GAME_CONTENT } from '../golden/sample';
import { hashWorld } from '../hash';
import { TEST_MAW } from '../hollow/boss/fixtures';
import { HOLLOW_CONTENT, TEST_QUIET } from '../hollow/fixtures';
import type { Player } from '../scripted';
import { PLAYERS } from '../scripted';
import { step } from '../step';
import { createWorld, type World } from '../world';
import { createArena, heldAtArena } from './arena';
import { blackGate } from './arena.fixtures';
import { gaitOf } from './gait';
import { poseAt } from './path';

/** The Maw alone at the arena: its boss phase and nobody else. */
const LONE_MAW: Encounter = {
  ...TEST_QUIET,
  id: 'test_lone_maw',
  variation: 'boss',
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    { at: 0.66, kind: 'boss', groups: [{ enemy: 'ashen_maw', count: 1, edge: 'ahead' }] },
  ],
};

function loneMaw(seed: string): World {
  const options = blackGate(seed, LONE_MAW.id);
  return createWorld({
    ...options,
    content: { ...GAME_CONTENT, encounters: { ...GAME_CONTENT.encounters, [LONE_MAW.id]: LONE_MAW } },
  });
}

/** Plays `player` for at most `n` steps, stopping once `until` holds. */
function play(world: World, n: number, player: Player, until = () => false): void {
  for (let k = 0; k < n && !until(); k++) step(world, player(world));
}

/** Takes the colossus up its way to `distance` at once, the Wayfarer a few metres behind it (the walk places it next step). */
function skipTo(world: World, distance: number): void {
  const pose = { x: 0, z: 0, heading: 0 };
  world.colossus.distance = distance;
  poseAt(world.colossusPath, distance - 4, pose);
  world.wayfarer.x = pose.x;
  world.wayfarer.z = pose.z;
}

/** The slot of the boss on the table, or −1. */
function bossSlot(world: World): number {
  const t = world.hollow.table;
  for (let i = 0; i < t.count; i++) if (t.used[i] === 1 && t.defs[t.kind[i] ?? 0]?.rank === 'boss') return i;
  return -1;
}

describe('the Black Gate', () => {
  it('stands at the arena on a footfall while the Maw lives, then walks on to the gate and is completed', () => {
    const world = loneMaw('arena-1');
    const player = PLAYERS.follower('arena-1');
    const a = world.arena;
    const swing = gaitOf(world.colossusDef).swing;
    expect(a.stopAt).toBeGreaterThan(0);
    expect((a.stopAt + 1e-4) / swing - 0.5).toBeCloseTo(Math.round((a.stopAt + 1e-4) / swing - 0.5), 6);
    skipTo(world, a.stopAt - 8);
    play(world, 60 * 60, player, () => heldAtArena(world));
    expect(heldAtArena(world)).toBe(true);
    expect(bossSlot(world)).toBeGreaterThanOrEqual(0);
    const clock = world.encounter.clock;
    play(world, 120, player);
    const c = world.colossus;
    expect(c.distance).toBe(a.stopAt);
    expect(c.speed).toBe(0);
    expect(c.feet.every((f) => !f.air)).toBe(true);
    expect(world.encounter.clock - clock).toBeCloseTo(120, 6);
    expect(bossBeaten(world)).toBe(false);

    // The Maw falls: the boss's objective, and the colossus walks on.
    world.hollow.table.health[bossSlot(world)] = 0;
    play(world, 60 * 120, player, () => world.ended);
    expect(world.objective.summary?.outcome).toBe('completed');
    expect(c.arrived).toBe(true);
  });

  it('has no arena for a script without a boss, nor for a map without an arena slot', () => {
    const ravine = createWorld({ ...blackGate('arena-2', 'ravine_siege') });
    expect(ravine.arena.stopAt).toBe(-1);
    const world = createWorld(blackGate('arena-2', 'causeway_crossing'));
    expect(world.arena.stopAt).toBe(-1);
    const strip = createWorld(testOptions('strip'));
    expect(createArena(strip.map, strip.colossusPath, LONE_MAW, strip.colossusDef).stopAt).toBe(-1);
  });

  it('hashes equal runs alike', () => {
    const once = () => {
      const world = loneMaw('arena-hash');
      skipTo(world, world.arena.stopAt - 8);
      play(world, 60 * 15, PLAYERS.follower('arena-hash'));
      return hashWorld(world);
    };
    expect(once()).toBe(once());
  });
});

describe("a boss's map without an arena", () => {
  it('is not completed by arriving while its boss lives; its fall completes it', () => {
    const arena: Encounter = {
      ...TEST_QUIET,
      id: 'test_walk_boss',
      phases: [
        { at: 0, kind: 'quiet', groups: [] },
        { at: 0.5, kind: 'boss', groups: [{ enemy: TEST_MAW.id, count: 1, edge: 'any' }] },
      ],
    };
    const options = testOptions('no-arena');
    const world = createWorld({
      ...options,
      map: { ...options.map, encounter: arena.id },
      content: {
        ...HOLLOW_CONTENT,
        enemies: { ...HOLLOW_CONTENT.enemies, [TEST_MAW.id]: TEST_MAW },
        encounters: { ...HOLLOW_CONTENT.encounters, [arena.id]: arena },
      },
    });
    expect(world.arena.stopAt).toBe(-1);
    const player = PLAYERS.follower('no-arena');
    skipTo(world, world.colossusPath.length - 4);
    play(world, 60 * 60, player, () => world.colossus.arrived);
    expect(world.colossus.arrived).toBe(true);
    const i = bossSlot(world);
    expect(i).toBeGreaterThanOrEqual(0);
    play(world, 120, player);
    expect(world.ended).toBe(false);
    world.hollow.table.health[i] = 0;
    play(world, 60 * 20, player, () => world.ended);
    expect(world.objective.summary?.outcome).toBe('completed');
  });
});
