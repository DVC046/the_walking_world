import { describe, expect, it } from 'vitest';
import { FrameGovernor, QUICK_WINDOWS, WINDOW } from './governor';

const run = (g: FrameGovernor, ms: number, frames: number) => {
  for (let i = 0; i < frames; i++) g.sample(ms);
};

describe('the frame governor', () => {
  it('starts at the device ratio, at most 2, the shadow every frame', () => {
    expect(new FrameGovernor(3).ratio).toBe(2);
    expect(new FrameGovernor(1.5).ratio).toBe(1.5);
    expect(new FrameGovernor(1).ratio).toBe(1);
    expect(new FrameGovernor(2).shadowEvery).toBe(1);
  });

  it('halves the shadow first, then falls a quarter a window down to 1, and drops the shadow last', () => {
    const g = new FrameGovernor(2);
    run(g, 16.7, WINDOW * 4);
    expect([g.ratio, g.shadowEvery]).toEqual([2, 1]);
    run(g, 28, WINDOW);
    expect([g.ratio, g.shadowEvery]).toEqual([2, 2]);
    run(g, 28, WINDOW);
    expect([g.ratio, g.shadowEvery]).toEqual([1.75, 2]);
    run(g, 28, WINDOW * 3);
    expect([g.ratio, g.shadowEvery]).toEqual([1, 2]);
    run(g, 28, WINDOW);
    expect([g.ratio, g.shadowEvery]).toEqual([1, 0]);
    run(g, 28, WINDOW * 10);
    expect([g.ratio, g.shadowEvery]).toEqual([1, 0]);
  });

  it('falls a rung for each 20 ms of a window far over, and starts on a rung it is given', () => {
    const g = new FrameGovernor(2);
    run(g, 45, WINDOW);
    expect([g.ratio, g.shadowEvery, g.level]).toEqual([1.75, 2, 2]);
    run(g, 70, WINDOW);
    expect([g.ratio, g.shadowEvery, g.level]).toEqual([1, 2, 5]);
    run(g, 70, WINDOW);
    expect([g.ratio, g.shadowEvery]).toEqual([1, 0]);
    const next = new FrameGovernor(2, 1, g.level);
    expect([next.ratio, next.shadowEvery]).toEqual([1, 0]);
    expect(new FrameGovernor(2, 1, 99).level).toBe(g.level);
    expect(new FrameGovernor(2, 1, -3).level).toBe(0);
  });

  it('on a screen of ratio 1, gives up the shadow alone', () => {
    const g = new FrameGovernor(1);
    run(g, 28, WINDOW);
    expect([g.ratio, g.shadowEvery]).toEqual([1, 2]);
    run(g, 28, WINDOW);
    expect([g.ratio, g.shadowEvery]).toEqual([1, 0]);
  });

  it('sheds the bloom once the ratio is low, before the shadow goes', () => {
    const g = new FrameGovernor(2);
    expect(g.bloom).toBe(true);
    run(g, 28, WINDOW * 3);
    expect([g.ratio, g.bloom]).toEqual([1.5, true]);
    run(g, 28, WINDOW);
    expect([g.ratio, g.bloom, g.shadowEvery]).toEqual([1.25, false, 2]);
    expect(new FrameGovernor(1).bloom).toBe(true);
  });

  it('climbs back only after a long run of quick frames, and ignores a hidden tab', () => {
    const g = new FrameGovernor(2);
    run(g, 28, WINDOW * 2);
    expect([g.ratio, g.shadowEvery]).toEqual([1.75, 2]);
    run(g, 8, WINDOW * (QUICK_WINDOWS - 1));
    expect(g.ratio).toBe(1.75);
    expect(g.sample(8)).toBe(false);
    run(g, 8, WINDOW - 1);
    expect([g.ratio, g.shadowEvery]).toEqual([2, 2]);
    run(g, 8, WINDOW * QUICK_WINDOWS);
    expect([g.ratio, g.shadowEvery]).toEqual([2, 1]);
    run(g, 5000, WINDOW * 3);
    expect([g.ratio, g.shadowEvery]).toEqual([2, 1]);
  });
});
