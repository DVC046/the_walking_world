import { createWorld, type JourneyState, NEUTRAL_FRAME, step, type World } from '@ww/game-core';
import { emptyArchive } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { stonesOf } from '../app/flow';
import { applyCheat, createCheatState } from '../dev/cheats';
import { afterMap, beginJourney, defaultJourney, endsStory, journeySample } from './journey';

function begun(search = '', n = 1): JourneyState {
  const j = beginJourney(search, n);
  if ('problems' in j) throw new Error(j.problems.join('; '));
  return j;
}

/** The journey's next map as a world, stepped `steps` times. */
function played(journey: JourneyState, steps = 10): World {
  const s = journeySample(journey);
  if ('problems' in s) throw new Error(s.problems.join('; '));
  const world = createWorld(s.options);
  for (let i = 0; i < steps; i++) step(world, NEUTRAL_FRAME);
  return world;
}

/** The map completed: the colossus arrived with the Wayfarer beside it (the dev panel's `arrive`). */
function completed(world: World): World {
  applyCheat(world, createCheatState(), { kind: 'arrive' });
  for (let i = 0; i < 5 && !world.ended; i++) step(world, NEUTRAL_FRAME);
  expect(world.objective.summary?.outcome).toBe('completed');
  return world;
}

describe('a journey on screen', () => {
  it('begins the expedition on the visit’s seed, unless the link names one', () => {
    expect(defaultJourney()).toBe('ashen_expedition');
    const j = begun('', 2);
    expect(j.journey).toBe('ashen_expedition');
    expect(j.maps).toEqual(['broken_causeway', 'hollow_ravine', 'the_black_gate']);
    expect(j.seed).toBe('journey/2');
    expect(begun('?seed=mine').seed).toBe('mine');
    expect(begun('?journey=quick_ravine').maps).toEqual(['hollow_ravine']);
  });

  it('begins the journey chosen in the hub (card M4.D2)', () => {
    const profile = { upgrades: [], archive: emptyArchive() };
    const j = beginJourney('', 1, profile, 'quick_causeway');
    if ('problems' in j) throw new Error(j.problems.join('; '));
    expect([j.journey, j.kind, j.maps]).toEqual(['quick_causeway', 'quick', ['broken_causeway']]);
    expect(beginJourney('', 1, profile, 'nowhere')).toEqual({ problems: ["no journey 'nowhere'"] });
  });

  it('begins with the profile’s upgrades and the discoveries it found', () => {
    const profile = {
      upgrades: ['stone_knuckles'],
      archive: { ...emptyArchive(), sites: ['hidden_workshop'] },
    };
    const j = beginJourney('', 1, profile);
    if ('problems' in j) throw new Error(j.problems.join('; '));
    expect(j.carry).toMatchObject({ upgrades: ['stone_knuckles'], discovered: ['hidden_workshop'] });
  });

  it('plays its next map built by the map’s seed, with its name and look', () => {
    const s = journeySample(begun());
    if ('problems' in s) throw new Error(s.problems.join('; '));
    expect(s.name).toBe('broken_causeway');
    expect(s.title).toBe('map.broken_causeway.name');
    expect(s.layout).toBe('seeded');
    expect(s.look?.sky).toBeDefined();
    expect(String(s.options.seed)).not.toBe('journey/1');
  });

  it('rests after a map completed with more to come, and goes on to the next map', () => {
    const j = begun();
    const world = completed(played(j));
    const after = afterMap(j, world);
    if (!('rest' in after)) throw new Error('no rest');
    const r = after.rest;
    expect(r.map).toBe('map.broken_causeway.name');
    expect(r.next).toBe('map.hollow_ravine.name');
    expect(r.stones).toEqual(['done', 'next', 'ahead']);
    expect(r.vitality).toBeLessThanOrEqual(r.maxVitality);
    expect(r.vitality).toBe(after.journey.carry.vitality);
    expect(r.left.outcome).toBe('left');
    const next = journeySample(after.journey);
    expect('name' in next && next.name).toBe('hollow_ravine');
  });

  it('ends with the journey’s result after a fall, a leave or its last map', () => {
    const j = begun();
    const fallen = played(j);
    fallen.colossus.vitality = 0;
    step(fallen, NEUTRAL_FRAME);
    const a = afterMap(j, fallen);
    expect('result' in a && a.result).toMatchObject({ outcome: 'fallen', fell: 'colossus' });
    expect('ending' in a && a.ending).toBe(false);

    const b = afterMap(j, played(j, 125));
    expect('result' in b && b.result).toMatchObject({ outcome: 'left', seconds: 2 });

    const quick = begun('?journey=quick_causeway');
    const c = afterMap(quick, completed(played(quick)));
    expect('result' in c && c.result).toMatchObject({
      outcome: 'completed',
      map: 'map.broken_causeway.name',
    });
    // A quick journey has no ending; an expedition completed plays it before its result (card M4.C4).
    expect('ending' in c && c.ending).toBe(false);
    expect(endsStory({ kind: 'expedition', end: 'completed' })).toBe(true);
    expect(endsStory({ kind: 'expedition', end: 'fallen' })).toBe(false);
  });

  it('lays the maps out as stones', () => {
    expect(stonesOf(3, 0)).toEqual(['next', 'ahead', 'ahead']);
    expect(stonesOf(3, 2)).toEqual(['done', 'done', 'next']);
  });
});
