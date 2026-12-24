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
