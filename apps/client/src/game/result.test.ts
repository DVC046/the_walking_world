import { NEUTRAL_FRAME } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { resultOf } from './result';
import { playSample } from './sample';
import { Session } from './session';

function session(seed?: string): Session {
  const s = playSample('', seed);
  if ('problems' in s) throw new Error(s.problems.join('; '));
  return new Session(s.options, () => NEUTRAL_FRAME);
}

describe('the result of a journey', () => {
  it('takes the seed a journey gives, unless the link names one', () => {
    const a = playSample('', 'journey/2');
    const b = playSample('?seed=mine', 'journey/2');
    expect('options' in a && a.options.seed).toBe('journey/2');
    expect('options' in b && b.options.seed).toBe('mine');
    expect('title' in a && a.title).toBe('map.broken_causeway.name');
  });

  it('is a journey left while the map runs, with the counts so far', () => {
    const s = session();
    for (let i = 0; i < 125; i++) s.tick();
    const r = resultOf(s.world, 'map.broken_causeway.name');
    expect(r.outcome).toBe('left');
    expect(r.fell).toBeUndefined();
    expect(r.seconds).toBe(2);
    expect(r.vitality).toBe(r.maxVitality);
    expect(r.zones.length).toBe(s.world.colossus.zones.length);
    expect(r.zones.every((z) => !z.broken)).toBe(true);
  });

  it("is the map's summary once it has ended: fallen with the colossus", () => {
    const s = session();
    for (let i = 0; i < 10; i++) s.tick();
    s.world.colossus.vitality = 0;
    s.tick();
    expect(s.world.ended).toBe(true);
    const r = resultOf(s.world, null);
    expect(r).toMatchObject({ outcome: 'fallen', fell: 'colossus', vitality: 0, map: null });
  });

  it('is fallen with the Wayfarer when the core cannot lift it', () => {
    const s = session();
    s.tick();
    s.world.colossus.energy = 0;
    s.world.wayfarer.health = 0;
    s.tick();
    expect(resultOf(s.world, null)).toMatchObject({ outcome: 'fallen', fell: 'wayfarer', lifted: 0 });
  });
});
