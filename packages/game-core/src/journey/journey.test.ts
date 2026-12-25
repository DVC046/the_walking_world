import { describe, expect, it } from 'vitest';
import { createWorld } from '../world';
import { hashJourney, journeyStart, journeySummary, mapSeed, nextMap, REST_RECOVERY, startJourney } from '.';
import { expedition, nextOptions, playJourney } from './journey.fixtures';
import { finishMap, leaveJourney, type MapResult } from './play';
import type { JourneyState } from './state';

/** A map's result by hand: completed with `vitality` of 3000 unless told otherwise. */
function result(over: Partial<MapResult['summary']> = {}, rest: Partial<MapResult> = {}): MapResult {
  return {
    summary: {
      outcome: 'completed',
      steps: 600,
      defeated: 10,
      lifted: 0,
      zonesBroken: 1,
      vitality: 1000,
      fragments: 4,
      materials: { ash_stone: 3 },
      defeatedKinds: {},
      found: [],
      memories: [],
      ...over,
    },
    maxVitality: 3000,
    boons: [],
    upgrades: [],
    ...rest,
  };
}

/** The maps a journey builds on its seed: each map's id and its cells, completing each by hand. */
function layouts(seed: string): string[] {
  let s: JourneyState = expedition(seed);
  const out: string[] = [];
  while (s.end === null) {
    const o = nextOptions(s);
    out.push(`${o.map.id}:${o.map.width}x${o.map.height}:${Array.from(o.map.cells).join('')}`);
    s = finishMap(s, result());
  }
  return out;
}

describe('a journey', () => {
  it('forks a seed per map, in order', () => {
    const s = expedition('j-1');
    expect(nextMap(s)).toEqual({ index: 0, map: 'broken_causeway', seed: mapSeed('j-1', 0) });
    expect(mapSeed('j-1', 0)).toBe('j-1/map:0');
    expect(new Set([0, 1, 2].map((i) => mapSeed('j-1', i))).size).toBe(3);
    expect(nextOptions(s).seed).toBe('j-1/map:0');
  });

  it('builds the same three maps from one seed every time, another seed others', () => {
    const a = layouts('same');
    expect(a).toHaveLength(3);
    expect(a.map((l) => l.split(':')[0])).toEqual(['broken_causeway', 'hollow_ravine', 'the_black_gate']);
    expect(layouts('same')).toEqual(a);
    expect(layouts('other')).not.toEqual(a);
  });

  it('carries vitality with 30 % recovered, boons, upgrades and discoveries; the zones mend, the Wayfarer heals', () => {
    let s = expedition('carry');
    const first = createWorld(nextOptions(s));
    expect(first.colossus.vitality).toBe(first.colossus.maxVitality);
    s = finishMap(
      s,
      result({ found: ['shrine_x'], memories: ['m1'] }, { boons: ['b1', 'b2'], upgrades: ['u1'] }),
    );
    expect(s.next).toBe(1);
    expect(s.carry).toEqual({
      vitality: 1000 + REST_RECOVERY * 3000,
      boons: ['b1', 'b2'],
      upgrades: ['u1'],
      discovered: ['shrine_x'],
    });
    expect(journeyStart(s)).toMatchObject({ vitality: 1900, boons: ['b1', 'b2'], discovered: ['shrine_x'] });

    // The next map's world starts from it: vitality carried, zones whole, the Wayfarer whole.
    const o = nextOptions({ ...s, carry: { ...s.carry, boons: [], upgrades: [] } });
    const w = createWorld(o);
    expect(w.colossus.vitality).toBe(1900);
    expect(w.colossus.zones.every((z) => z.integrity === z.maxIntegrity && !z.broken)).toBe(true);
    expect(w.wayfarer.health).toBe(w.wayfarer.maxHealth);
    expect(o.start.discovered).toEqual(['shrine_x']);

    // Recovery never passes the whole; materials and memories add up.
    s = finishMap(
      s,
      result({ vitality: 2900, materials: { ash_stone: 2, old_iron: 1 }, memories: ['m1', 'm2'] }),
    );
    expect(s.carry.vitality).toBe(3000);
    expect(s.materials).toEqual({ ash_stone: 5, old_iron: 1 });
    expect(s.memories).toEqual(['m1', 'm2']);
  });

  it('ends completed after the last map, fallen on a fall, left from the pause or between maps', () => {
    let s = expedition('ends');
    for (let i = 0; i < 3; i++) s = finishMap(s, result());
    expect(s.end).toBe('completed');
    expect(nextMap(s)).toBeNull();
    expect(() => finishMap(s, result())).toThrow(RangeError);
    const sum = journeySummary(s);
    expect(sum).toMatchObject({
      end: 'completed',
      completed: 3,
      maps: 3,
      steps: 1800,
      defeated: 30,
      fragments: 12,
    });
    expect(sum.materials).toEqual({ ash_stone: 9 });

    const fallen = finishMap(
      finishMap(expedition('ends'), result()),
      result({ outcome: 'fallen', fell: 'colossus' }),
    );
    expect(fallen).toMatchObject({ end: 'fallen', fell: 'colossus', next: 1 });
    expect(fallen.materials).toEqual({ ash_stone: 6 });
    expect(journeySummary(fallen)).toMatchObject({ completed: 1, fell: 'colossus' });

    const left = finishMap(expedition('ends'), result({ outcome: 'left' }));
    expect(left).toMatchObject({ end: 'left', next: 0 });
    expect(left.materials).toEqual({ ash_stone: 3 });

    const between = leaveJourney(finishMap(expedition('ends'), result()));
    expect(between).toMatchObject({ end: 'left', next: 1 });
    expect(leaveJourney(between)).toBe(between);
  });

  it('a quick journey is its one map', () => {
    const s = startJourney({ id: 'q', kind: 'quick', maps: ['hollow_ravine'] }, 'q', {
      wayfarer: 'wayfarer',
      colossus: 'last_pilgrim',
    });
    expect(nextOptions(s).map.id).toBe('hollow_ravine');
    expect(finishMap(s, result()).end).toBe('completed');
  });

  it('plays three maps to equal hashes, each replaying to its own', () => {
    const a = playJourney(expedition('hash'), 'guardian', 900, 'completed');
    const b = playJourney(expedition('hash'), 'guardian', 900, 'completed');
    expect(a.state.played).toHaveLength(3);
    expect(a.hashes).toEqual(b.hashes);
    expect(a.replayed).toEqual(a.hashes);
    expect(a.journeyHash).toBe(b.journeyHash);
    expect(a.journeyHash).toBe(hashJourney(a.state));
    expect(playJourney(expedition('hash-2'), 'guardian', 900, 'completed').journeyHash).not.toBe(
      a.journeyHash,
    );
  });
});
