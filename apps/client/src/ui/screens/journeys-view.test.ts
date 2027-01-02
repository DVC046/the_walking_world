import { JOURNEYS, MAPS_BY_ID } from '@ww/game-data';
import type { Journey } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { isOpen, journeyHub } from './journeys-view';

const journey = (id: string, kind: Journey['kind'], maps: string[], unlock: Journey['unlock']): Journey => ({
  id,
  name: `journey.${id}.name`,
  hint: `journey.${id}.hint`,
  kind,
  region: 'r',
  maps,
  unlock,
});

describe('the journey hub', () => {
  it('opens a journey from the start or once its map is reached', () => {
    expect(isOpen({ unlock: 'start' }, [])).toBe(true);
    expect(isOpen({ unlock: { reached: 'b' } }, ['a'])).toBe(false);
    expect(isOpen({ unlock: { reached: 'b' } }, ['a', 'b'])).toBe(true);
  });

  it('lists the long journeys, then the quick ones in the order walked, a locked one with the map that opens it', () => {
    const hub = journeyHub(
      [
        journey('q3', 'quick', ['c'], { reached: 'gone' }),
        journey('q2', 'quick', ['b'], { reached: 'b' }),
        journey('ex', 'expedition', ['a', 'b'], 'start'),
        journey('q1', 'quick', ['a'], 'start'),
      ],
      ['a'],
      { b: { name: 'map.b.name' } },
    );
    expect(hub.long.map((o) => [o.id, o.maps, o.open])).toEqual([['ex', 2, true]]);
    expect(hub.quick.map((o) => [o.id, o.open, o.needs])).toEqual([
      ['q1', true, null],
      ['q2', false, 'map.b.name'],
      ['q3', false, null],
    ]);
  });

  it("the data's: the first expedition and the causeway open from the start, the rest once their maps are reached", () => {
    const fresh = journeyHub(JOURNEYS, [], MAPS_BY_ID);
    expect(fresh.long.length).toBeGreaterThan(0);
    expect(fresh.long.map((o) => [o.id, o.open, o.needs])).toEqual([
      ['ashen_expedition', true, null],
      ['long_way_round', false, 'map.hollow_ravine.name'],
    ]);
    // The second expedition opens after the first one's first map.
    const ravine = journeyHub(JOURNEYS, ['broken_causeway', 'hollow_ravine'], MAPS_BY_ID);
    expect(ravine.long.every((o) => o.open)).toBe(true);
    expect(fresh.quick.filter((o) => o.open).length).toBe(1);
    expect(fresh.quick.filter((o) => !o.open).every((o) => o.needs !== null)).toBe(true);
    const all = journeyHub(
      JOURNEYS,
      JOURNEYS.flatMap((j) => j.maps),
      MAPS_BY_ID,
    );
    expect(all.quick.every((o) => o.open)).toBe(true);
    expect(all.quick.map((o) => o.first)).toEqual([
      'broken_causeway',
      'hollow_ravine',
      'the_black_gate',
      'pale_drifts',
      'cinder_wood',
      'sunken_court',
    ]);
  });
});
