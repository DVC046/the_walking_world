// What the phases' kinds mean beyond sending groups (docs/systems/journey.md#encounters): an objective phase holds the
// next while its objective is open, a boss phase until its boss has entered and fallen, an elite phase marks its
// elite; and the game's scripts leave the colossus a quarter of its walk in quiet phases.
import { COLOSSI_BY_ID, ENCOUNTERS_BY_ID, MAPS_BY_ID, MODULES, WAYFARERS_BY_ID } from '@ww/game-data';
import type { Encounter, Enemy } from '@ww/shared/schemas';
import { assembleMap } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import { testOptions } from '../fixtures';
import { GAME_CONTENT, SAMPLE_START, sampleOptions } from '../golden/sample';
import { hashWorld } from '../hash';
import { HOLLOW_CONTENT, place, TEST_HOLLOWLING, TEST_HUNTER } from '../hollow/fixtures';
import { NEUTRAL_FRAME } from '../input';
import { follower } from '../scripted';
import { step } from '../step';
import { createWorld, type World, type WorldOptions } from '../world';
import { holds, meetObjective, OBJECTIVE_MET, openObjective, RETRY } from './director';

const TEST_ELITE: Enemy = { ...TEST_HUNTER, id: 'test_elite', rank: 'elite' };
const TEST_BOSS: Enemy = {
  ...TEST_HUNTER,
  id: 'test_boss',
  rank: 'boss',
  phases: [{ below: 0.5, roar: 60, adds: [], attacks: TEST_HUNTER.attacks }],
};

/** One phase of each kind that holds or marks, a quiet one after each. */
const TEST_KINDS: Encounter = {
  id: 'test_kinds',
  name: 'encounter.test_kinds.name',
  hint: 'encounter.test_kinds.hint',
  variation: 'boss',
  cap: 20,
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    { at: 0.1, kind: 'objective', groups: [{ enemy: TEST_HOLLOWLING.id, count: 1, edge: 'any' }] },
    { at: 0.2, kind: 'quiet', groups: [] },
    { at: 0.3, kind: 'elite', groups: [{ enemy: TEST_ELITE.id, count: 1, edge: 'any' }] },
    { at: 0.4, kind: 'quiet', groups: [] },
    {
      at: 0.5,
      kind: 'boss',
      groups: [
        { enemy: TEST_BOSS.id, count: 1, edge: 'any' },
        { enemy: TEST_HOLLOWLING.id, count: 2, edge: 'any', every: 300 },
      ],
    },
    { at: 0.6, kind: 'quiet', groups: [] },
  ],
};

function kindsWorld(seed: string): World {
  const options = testOptions(seed);
  return createWorld({
    ...options,
    map: { ...options.map, encounter: TEST_KINDS.id },
    content: {
      ...HOLLOW_CONTENT,
      enemies: { ...HOLLOW_CONTENT.enemies, [TEST_ELITE.id]: TEST_ELITE, [TEST_BOSS.id]: TEST_BOSS },
      encounters: { ...HOLLOW_CONTENT.encounters, [TEST_KINDS.id]: TEST_KINDS },
    },
  });
}

/** Sets the colossus at a share of its path and steps once; returns the step's event types. */
function walkTo(world: World, share: number): string[] {
  world.colossus.distance = Math.max(world.colossus.distance, share * world.colossusPath.length);
  step(world, NEUTRAL_FRAME);
  return world.events.map((e) => e.type);
}

describe('the kinds of phases', () => {
  it('an objective phase holds the next while its objective is open, and releases it when met', () => {
    const world = kindsWorld('objective');
    walkTo(world, 0.12);
    expect(world.encounter.phase).toBe(1);
    expect(holds(world)).toBe(false);
    openObjective(world);
    expect(holds(world)).toBe(true);
    for (let s = 0; s < 30; s++) walkTo(world, 0.25);
    expect(world.encounter.phase).toBe(1);
    meetObjective(world);
    expect(world.events.some((e) => e.type === 'objective' && e.ref === 'objective')).toBe(true);
    expect(world.encounter.objective).toBe(OBJECTIVE_MET);
    walkTo(world, 0.25);
    expect(world.encounter.phase).toBe(2);
  });

  it('an objective nobody opens holds nothing: the phase moves on by the share', () => {
    const world = kindsWorld('open');
    walkTo(world, 0.12);
    walkTo(world, 0.22);
    expect(world.encounter.phase).toBe(2);
  });

  it('an elite phase marks its elite until it falls; a boss phase holds until its boss falls', () => {
    const world = kindsWorld('boss');
    const t = world.hollow.table;
    walkTo(world, 0.12);
    walkTo(world, 0.22);
    const elite = walkTo(world, 0.32);
    expect(elite).toContain('elite_entered');
    const marked = world.encounter.marked;
    expect(t.defs[t.kind[marked] ?? -1]?.id).toBe(TEST_ELITE.id);
    walkTo(world, 0.42); // an elite holds nothing
    expect(world.encounter.phase).toBe(4);
    t.health[marked] = 0;
    walkTo(world, 0.42);
    expect(world.encounter.marked).toBe(-1);

    // On `TEST_MAP` the ring has room once the colossus is far from the Wayfarer; till then the boss tries again.
    let boss = walkTo(world, 0.52).includes('elite_entered');
    for (let s = 0; s < RETRY * 10 && !boss; s++) boss = walkTo(world, 0.9).includes('elite_entered');
    expect(world.encounter.phase).toBe(5);
    expect(boss).toBe(true);
    const slot = world.encounter.marked;
    expect(t.defs[t.kind[slot] ?? -1]?.id).toBe(TEST_BOSS.id);
    for (let s = 0; s < 120; s++) walkTo(world, 0.9);
    expect(world.encounter.phase).toBe(5);
    expect(holds(world)).toBe(true);
    t.health[slot] = 0;
    const fell = walkTo(world, 0.9);
    expect(fell).toContain('objective');
    expect(world.encounter.phase).toBe(6);
  });

  it('a boss that cannot enter tries again until it does, and holds its phase meanwhile', () => {
    const world = kindsWorld('full');
    const t = world.hollow.table;
    const crowd: number[] = [];
    for (let k = 0; k < TEST_KINDS.cap; k++)
      crowd.push(place(world, TEST_HOLLOWLING.id, 4 + (k % 5) * 2, 40 + Math.floor(k / 5) * 2));
    const first = walkTo(world, 0.52);
    expect(world.encounter.phase).toBe(5);
    expect(first).not.toContain('elite_entered');
    expect(holds(world)).toBe(true);
    for (const i of crowd.slice(0, 3)) t.health[i] = 0;
    let entered = false;
    for (let s = 0; s < RETRY + 5 && !entered; s++) entered = walkTo(world, 0.9).includes('elite_entered');
    expect(entered).toBe(true);
    expect(world.encounter.phase).toBe(5);
    expect(t.defs[t.kind[world.encounter.marked] ?? -1]?.id).toBe(TEST_BOSS.id);
  });

  it('equal seeds give equal hashes', () => {
    const a = kindsWorld('hash');
    const b = kindsWorld('hash');
    for (const w of [a, b]) {
      walkTo(w, 0.12);
      openObjective(w);
      for (let s = 0; s < 60; s++) walkTo(w, 0.3);
      meetObjective(w);
      for (let s = 0; s < 600; s++) walkTo(w, Math.min(0.95, 0.3 + s / 1000));
    }
    expect(hashWorld(a)).toBe(hashWorld(b));
  });
});

/** The share of the colossus's walking time (the encounter's clock) spent in quiet phases, the Hollow left out. */
function quietShare(options: WorldOptions, id: string): number {
  const def = ENCOUNTERS_BY_ID[id];
  if (!def) throw new Error(`no encounter ${id}`);
  const silent: Encounter = { ...def, phases: def.phases.map((p) => ({ ...p, groups: [] })) };
  const world = createWorld({
    ...options,
    map: { ...options.map, encounter: id },
    content: { ...GAME_CONTENT, encounters: { ...GAME_CONTENT.encounters, [id]: silent } },
  });
  const play = follower(id);
  let quiet = 0;
  let last = 0;
  for (let s = 0; s < 30_000 && !world.colossus.arrived; s++) {
    step(world, play(world));
    const walked = world.encounter.clock - last;
    last = world.encounter.clock;
    if (def.phases[world.encounter.phase]?.kind === 'quiet') quiet += walked;
  }
  expect(world.colossus.arrived).toBe(true);
  return quiet / world.encounter.clock;
}

describe('the game’s scripts', () => {
  it('every wave is followed by a quiet phase', () => {
    for (const def of Object.values(ENCOUNTERS_BY_ID)) {
      def.phases.forEach((p, k) => {
        if (p.kind === 'wave') expect(def.phases[k + 1]?.kind, `${def.id} after ${p.at}`).toBe('quiet');
      });
    }
  });

  it('every encounter but the boss’s is quiet for a quarter of the colossus’s walk', {
    timeout: 60_000,
  }, () => {
    expect(quietShare(sampleOptions('quiet', SAMPLE_START), 'causeway_crossing')).toBeGreaterThanOrEqual(
      0.25,
    );
    const wayfarer = WAYFARERS_BY_ID[SAMPLE_START.wayfarer];
    const colossus = COLOSSI_BY_ID[SAMPLE_START.colossus];
    if (!wayfarer || !colossus) throw new Error('no wayfarer or colossus');
    for (const def of Object.values(MAPS_BY_ID)) {
      if (ENCOUNTERS_BY_ID[def.encounter]?.variation === 'boss') continue;
      const { map } = assembleMap({ map: def, modules: MODULES, wayfarer, colossus });
      if (!map) throw new Error(`${def.id} did not build`);
      const options = { map, content: GAME_CONTENT, seed: 'quiet', start: SAMPLE_START };
      expect(quietShare(options, def.encounter), def.id).toBeGreaterThanOrEqual(0.25);
    }
  });
});
