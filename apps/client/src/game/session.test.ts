import { NEUTRAL_FRAME, quantizeMove, run } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { playSample, type Sample } from './sample';
import { MAX_CATCH_UP, Session, STEP } from './session';

function sample(search = '?play'): Sample {
  const s = playSample(search);
  if ('problems' in s) throw new Error(s.problems.join('; '));
  return s;
}

/** North at full stick: the Wayfarer walks up the map. */
const north = () => ({ ...NEUTRAL_FRAME, ...quantizeMove(0, 1) });

describe('the play samples', () => {
  it('builds the causeway by default and a map by its id; names what it cannot build', () => {
    expect(sample('').name).toBe('causeway');
    expect(sample('?play=broken_causeway').options.map.height).toBeGreaterThan(24);
    const none = playSample('?play=nowhere');
    expect('problems' in none && none.problems[0]).toMatch(/nowhere/);
  });

  it('plays a map with its encounter, the causeway with the first map of its region, a crowd on asking', () => {
    expect(sample('?play=broken_causeway').options.map.encounter).toBe('causeway_crossing');
    expect(sample('?play').options.map.encounter).toBe('causeway_crossing');
    const crowd = sample('?play&crowd=60').options;
    expect(crowd.map.encounter).toBe('crowd');
    const s = new Session(crowd, () => NEUTRAL_FRAME);
    s.tick();
    expect(s.projection().hollow).toBe(60);
  });
});

describe('the session and rendering', () => {
  it('keeps the events of the steps run since the last frame, and the time drawn', () => {
    const s = new Session(sample('?play&crowd=8').options, () => NEUTRAL_FRAME);
    s.advance(STEP * 2 + STEP / 4);
    expect(s.events.filter((e) => e.type === 'hollow_spawned')).toHaveLength(8);
    expect(s.now).toBeCloseTo(1.25, 9);
    s.advance(STEP / 2);
    expect(s.events).toHaveLength(0);
    expect(s.now).toBeCloseTo(1.75, 9);
  });
});

describe('the session', () => {
  it('runs one step per 1/60 s with a frame each, recorded in the log', () => {
    const s = new Session(sample().options, north);
    expect(s.advance(STEP * 3 + STEP / 2)).toBe(3);
    expect(s.world.step).toBe(3);
    expect(s.log.steps).toBe(3);
    expect(s.alpha).toBeCloseTo(0.5, 5);
  });

  it('catches up at most five steps after a long frame, then drops the rest', () => {
    const s = new Session(sample().options, north);
    expect(s.advance(1)).toBe(MAX_CATCH_UP);
    expect(s.alpha).toBe(0);
    expect(s.projection().dropped).toBe(1);
    expect(s.advance(STEP)).toBe(1);
  });

  it('pauses in a hidden tab and does not catch the time away up', () => {
    const s = new Session(sample().options, north);
    s.setHidden(true);
    expect(s.advance(0.5)).toBe(0);
    expect(s.projection().paused).toBe(true);
    s.setHidden(false);
    expect(s.advance(STEP)).toBe(1);
    expect(s.world.step).toBe(1);
  });

  it('draws the actors between the last two steps', () => {
    const s = new Session(sample().options, north);
    for (let i = 0; i < 30; i++) s.tick();
    const before = s.world.wayfarer.z;
    s.tick();
    const after = s.world.wayfarer.z;
    expect(after).toBeGreaterThan(before);
    s.advance(STEP / 2);
    expect(s.view().wayfarer.z).toBeCloseTo((before + after) / 2, 5);
  });

  it('keeps a log that replays to the same world', () => {
    const { options } = sample();
    let k = 0;
    const s = new Session(options, () => ({
      ...NEUTRAL_FRAME,
      ...quantizeMove(Math.sin(k / 20), 1),
      buttons: k++ % 7 === 0 ? 1 : 0,
    }));
    for (let i = 0; i < 240; i++) s.tick();
    expect(run({ ...options, log: s.logText() }).hash).toBe(s.hash());
  });
});

describe('the boon offer', () => {
  /** A session whose Resonator fills on its first step (ten fragments taken). */
  const full = (choice: 'wait' | 'first' | 'source') => {
    const s = new Session(sample().options, north, { choice });
    s.world.pickups.taken[s.world.pickups.fragment] = 10;
    s.tick();
    expect(s.world.resonator.offer).toHaveLength(3);
    return s;
  };

  it('waits on the player: no steps while the offer stands, one step takes the card chosen, then the clock runs', () => {
    const s = full('wait');
    const at = s.world.step;
    const logged = s.log.steps;
    expect(s.choosing).toBe(true);
    expect(s.advance(STEP * 4)).toBe(0);
    expect(s.log.steps).toBe(logged);
    s.choose(5); // no such card
    expect(s.world.resonator.offer).not.toBeNull();
    const card = s.world.resonator.offer?.[2]?.boon;
    s.choose(2);
    expect(s.choosing).toBe(false);
    expect(s.world.boons).toEqual([card]);
    expect(s.events.some((e) => e.type === 'boon_chosen' && e.subject === 2)).toBe(true);
    expect(s.world.step).toBe(at);
    expect(s.advance(STEP * 2)).toBe(2);
    expect(s.world.step).toBe(at + 2);
    // The choice is in the log: the frame that took it carries `choose`.
    expect(s.log.steps).toBe(logged + 3);
  });

  it('takes the first card at once on `first`, and leaves the frames to answer on `source`', () => {
    const first = full('first');
    first.tick();
    expect(first.world.resonator.offer).toBeNull();
    expect(first.world.boons).toHaveLength(1);
    const source = full('source');
    expect(source.choosing).toBe(false);
    for (let i = 0; i < 5; i++) source.tick();
    expect(source.world.resonator.offer).not.toBeNull();
  });
});
