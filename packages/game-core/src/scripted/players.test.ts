// The scripted players' dodging and recall (card M5.A3, docs/systems/scripted.md): the guardian and the careless player
// step out of a spit's landing circle as they do any warning; the random player, lost, holds the recall until it is
// pulled back beside the colossus. Test ids (ADR 0013).
import type { Encounter, Enemy } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { wakeBand } from '../colossus/wake';
import { TEST_COLOSSUS, TEST_CONTENT, testOptions } from '../fixtures';
import { HOLLOW_CONTENT, place, TEST_HOLLOWLING, TEST_QUIET } from '../hollow/fixtures';
import { Button, NEUTRAL_FRAME } from '../input';
import { step } from '../step';
import { createWorld, type World } from '../world';
import { careless, guardian, openWay, type Player, random } from './players';

/** A spitter that never falls: the Screamer's spit and distance, nothing else. */
const SPITTER: Enemy = {
  ...TEST_HOLLOWLING,
  id: 'test_spitter',
  role: 'ranged',
  health: 50_000,
  speed: 2.5,
  radius: 0.5,
  mass: 0.3,
  targets: { prefer: 'wayfarer', aggro: 30, zone: 'back', outsideWakeOnly: false },
  behaviours: [{ kind: 'keep_distance', min: 10, max: 14 }],
  attacks: [
    {
      kind: 'spit',
      damage: 8,
      colossusDamage: 10,
      warn: 40,
      range: 14,
      speed: 9,
      radius: 0.8,
      projectile: 0.25,
      knockback: 0.8,
      cooldown: 120,
    },
  ],
};

/** An encounter that names the spitter and brings nobody while the colossus stands at its start. */
const SPIT_QUIET: Encounter = {
  ...TEST_QUIET,
  id: 'test_spit_quiet',
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    { at: 1, kind: 'wave', groups: [{ enemy: SPITTER.id, count: 1, edge: 'any' }] },
  ],
};

/** The test strip with its colossus standing at its start (a stagger without end), a spitter 3 m before the Wayfarer. */
function spitWorld(seed: string): World {
  const options = testOptions(seed);
  const world = createWorld({
    ...options,
    map: { ...options.map, encounter: SPIT_QUIET.id },
    content: {
      ...HOLLOW_CONTENT,
      enemies: { ...HOLLOW_CONTENT.enemies, [SPITTER.id]: SPITTER },
      encounters: { ...HOLLOW_CONTENT.encounters, [SPIT_QUIET.id]: SPIT_QUIET },
    },
  });
  world.colossus.staggerUntil = 1e9;
  place(world, SPITTER.id, world.wayfarer.x, 9);
  return world;
}

/** Spits warned and the Wayfarer's hits by them over `steps` steps of `player`. */
function spits(player: Player, seed: string, steps = 1800): { warned: number; hits: number } {
  const world = spitWorld(seed);
  const ids = new Set<number>();
  let hits = 0;
  for (let s = 0; s < steps; s++) {
    step(world, player(world));
    for (const e of world.events) {
      const a = world.attacks.find((x) => x.id === e.subject);
      if (e.type === 'warned' && e.ref === SPITTER.id && a?.kind === 'spit') ids.add(e.subject ?? -1);
      else if (e.type === 'wayfarer_hurt' && ids.has(e.subject ?? -1)) hits++;
    }
  }
  return { warned: ids.size, hits };
}

describe('the scripted players and the spit', () => {
  it('a still Wayfarer is hit; the guardian and the careless player step out of every landing circle', () => {
    const still = spits(() => NEUTRAL_FRAME, 'spit-still');
    expect(still.warned).toBeGreaterThanOrEqual(8);
    expect(still.hits).toBeGreaterThanOrEqual(3);
    for (const [name, player] of [
      ['guardian', guardian('spit')],
      ['careless', careless('spit')],
    ] as const) {
      const run = spits(player, `spit-${name}`);
      expect(run.warned, name).toBeGreaterThanOrEqual(8);
      expect(run.hits, name).toBe(0);
    }
  });
});

describe('the random player', () => {
  it('holds the recall when lost and is pulled back into the Wake', () => {
    // A colossus whose lost band starts within the strip: 30 m.
    const colossus = { ...TEST_COLOSSUS, wake: { ...TEST_COLOSSUS.wake, far: 20, lost: 30 } };
    const world = createWorld({
      ...testOptions('lost'),
      content: { ...TEST_CONTENT, colossi: { [colossus.id]: colossus } },
    });
    world.colossus.staggerUntil = 1e9;
    // Far down the strip from the colossus at its start: beyond the lost band.
    world.wayfarer.x = 12;
    world.wayfarer.z = world.map.height - 2;
    expect(wakeBand(world)).toBe('lost');
    const play = random('lost');
    const frame = play(world);
    expect(frame.buttons & Button.recall).toBe(Button.recall);
    expect(frame.x).toBe(0);
    expect(frame.y).toBe(0);
    for (let s = 0; s < 120 && world.recall.count === 0; s++) step(world, play(world));
    expect(world.recall.count).toBe(1);
    expect(wakeBand(world)).toBe('wake');
  });
});

describe('the guardian, its way to a pursuer', () => {
  it('is open only where no wall stands across it (M5.A4: a pursuer across a wall pinned it in a corner)', () => {
    const world = createWorld(testOptions('way'));
    // The strip's ruin wall at z 16 from x 4 to 8, a one-cell gap at x 9, a ruin at x 10.
    expect(openWay(world, 6.5, 12, 6.5, 20, 0.2)).toBe(false);
    expect(openWay(world, 10.5, 12, 10.5, 20, 0.2)).toBe(false);
    expect(openWay(world, 9.5, 12, 9.5, 20, 0.2)).toBe(true);
    expect(openWay(world, 12, 12, 12, 20, 0.2)).toBe(true);
    expect(openWay(world, 12, 12, 6.5, 20, 0.2)).toBe(false);
  });
});
