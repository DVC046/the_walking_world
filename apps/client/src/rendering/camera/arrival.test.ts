import { describe, expect, it } from 'vitest';
import { ARRIVAL_SECONDS, Arrival } from './arrival';
import type { CameraPose, Focus } from './rig';

const play: CameraPose = {
  target: { x: 2, y: 0, z: 3 },
  position: { x: 2 - 18, y: 30, z: 3 - 18 },
  distance: Math.hypot(18, 30, 18),
};
const focus = (x = 0): Focus => ({
  wayfarer: { x, z: 4 },
  colossus: { x: 0, z: 0, heading: 0 },
  frame: 'wake',
});

describe('the arrival', () => {
  it('opens low before the face, on the side it looks to', () => {
    const p = new Arrival().update(0.016, focus(), play, 1.6);
    expect(p.position.z).toBeGreaterThan(15);
    expect(p.position.y).toBeLessThan(13);
    expect(p.target.y).toBeGreaterThan(5);
  });

  it('ends exactly in the play view and stays there', () => {
    const a = new Arrival();
    let p = play;
    for (let s = 0; s < ARRIVAL_SECONDS + 0.1; s += 1 / 60) p = a.update(1 / 60, focus(), play, 1.6);
    expect(a.done).toBe(true);
    expect(p).toBe(play);
  });

  it('never jumps, and stays above the ground', () => {
    const a = new Arrival();
    let last = a.update(1 / 60, focus(), play, 0.46);
    for (let s = 0; s < ARRIVAL_SECONDS; s += 1 / 60) {
      const p = a.update(1 / 60, focus(), play, 0.46);
      const step = Math.hypot(
        p.position.x - last.position.x,
        p.position.y - last.position.y,
        p.position.z - last.position.z,
      );
      expect(step).toBeLessThan(1.6);
      expect(p.position.y).toBeGreaterThan(5);
      last = p;
    }
  });

  it('hurries home once the Wayfarer moves or something warns', () => {
    const frames = (next: (n: number) => Focus) => {
      const a = new Arrival();
      let n = 0;
      while (!a.done && n < 1000) a.update(1 / 60, next(n++), play, 1);
      return n;
    };
    const whole = frames(() => focus());
    expect(frames((n) => focus(n * 0.1))).toBeLessThan(whole / 3);
    expect(frames(() => ({ ...focus(), threatened: true }))).toBeLessThan(whole / 3);
  });

  it('is nothing without a colossus', () => {
    expect(new Arrival().update(0.016, { wayfarer: { x: 0, z: 0 }, frame: 'wake' }, play, 1)).toBe(play);
  });
});
