import type { SimEvent } from '@ww/game-core';
import { SOUNDS } from '@ww/game-data';
import type { SoundCue } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { distanceGain, NEAR, PAN_MAX, place, Throttle } from './place';
import { MARK_ANSWER, Score } from './score';

const cue = (id: string): SoundCue => {
  const s = SOUNDS.find((x) => x.id === id);
  if (!s || s.kind !== 'cue') throw new Error(`no cue ${id}`);
  return s;
};
const ev = (type: SimEvent['type'], step: number, ref?: string): SimEvent => ({
  type,
  step,
  x: 0,
  z: 0,
  ref,
});

describe('where a cue is heard from', () => {
  it('is whole near the Wayfarer and quieter with distance, so the footfalls say how far it has strayed', () => {
    const far = cue('footfall_far').range;
    expect(distanceGain(0, undefined)).toBe(1);
    expect(distanceGain(NEAR, undefined)).toBe(1);
    let before = 1;
    for (let d = 20; d <= 110; d += 10) {
      const g = distanceGain(d, far);
      expect(g).toBeLessThan(before);
      expect(g).toBeGreaterThan(0);
      before = g;
    }
    expect(distanceGain(121, far)).toBe(0);
    expect(distanceGain(10, far)).toBe(0); // the near footfall's, not the far one's
  });

  it('pans by where it lies across the screen, never past its widest', () => {
    // The follow camera looks along +x +z: screen right is (−1, +1) on the ground.
    expect(place(-10, 10, undefined).pan).toBeGreaterThan(0);
    expect(place(10, -10, undefined).pan).toBeLessThan(0);
    expect(Math.abs(place(10, 10, undefined).pan)).toBeLessThan(1e-9); // straight up the screen
    expect(place(-500, 500, undefined).pan).toBeCloseTo(PAN_MAX, 9);
  });

  it('starts one id once in its gap and a few a frame, a warning never held back', () => {
    const t = new Throttle(0.06, 2);
    const dies = cue('hollow_dies');
    expect(t.admit(dies, 0)).toBe(true);
    expect(t.admit(dies, 0.01)).toBe(false);
    expect(t.admit(cue('blade_swing'), 0.01)).toBe(true);
    expect(t.admit(cue('blade_hit'), 0.01)).toBe(false); // two this frame already
    const warning = SOUNDS.find((s): s is SoundCue => s.kind === 'cue' && s.warning !== undefined);
    expect(warning && t.admit(warning, 0.01)).toBe(true);
    t.frame();
    expect(t.admit(dies, 0.1)).toBe(true);
  });
});

describe('the music of a map', () => {
  it('walks to the exploration piece, fights to the combat piece rising with each fight, and to the boss', () => {
    const s = new Score();
    expect(s.moment).toBe('exploration');
    s.read(ev('phase', 1, 'quiet'));
    expect(s.mood()).toEqual({ thin: 0, rise: 0 });
    s.read(ev('phase', 2, 'wave'));
    expect([s.moment, s.rise]).toEqual(['combat', 0]);
    s.read(ev('phase', 3, 'quiet'));
    expect([s.moment, s.rise]).toEqual(['exploration', 0]);
    s.read(ev('phase', 4, 'objective'));
    expect([s.moment, s.rise]).toEqual(['combat', 1]);
    s.read(ev('phase', 5, 'elite'));
    s.read(ev('phase', 6, 'wave'));
    expect(s.rise).toBe(2);
    s.read(ev('phase', 7, 'boss'));
    expect(s.moment).toBe('boss');
    expect(s.read(ev('objective', 8, 'boss'))).toBe(true); // the motif on its fall
    expect(s.moment).toBe('exploration');
  });

  it("sounds the colossus's motif on the Mark's answer and a map completed, not on any strike or a fall", () => {
    const s = new Score();
    expect(s.read(ev('support_fired', 10))).toBe(false);
    s.read(ev('mark_placed', 100));
    expect(s.read(ev('support_fired', 100 + MARK_ANSWER))).toBe(true);
    expect(s.read(ev('support_fired', 101 + MARK_ANSWER))).toBe(false);
    expect(s.read(ev('map_ended', 900, 'completed'))).toBe(true);
    expect(s.read(ev('map_ended', 900, 'fallen'))).toBe(false);
  });
});
