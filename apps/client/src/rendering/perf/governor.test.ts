import { describe, expect, it } from 'vitest';
import { PixelRatioGovernor, QUICK_WINDOWS, WINDOW } from './governor';

const run = (g: PixelRatioGovernor, ms: number, frames: number) => {
  for (let i = 0; i < frames; i++) g.sample(ms);
};

describe('the pixel ratio governor', () => {
  it('starts at the device ratio, at most 2', () => {
    expect(new PixelRatioGovernor(3).ratio).toBe(2);
    expect(new PixelRatioGovernor(1.5).ratio).toBe(1.5);
    expect(new PixelRatioGovernor(1).ratio).toBe(1);
  });

  it('falls a quarter a window while frames run long, down to 1', () => {
    const g = new PixelRatioGovernor(2);
    run(g, 16.7, WINDOW * 4);
    expect(g.ratio).toBe(2);
    run(g, 28, WINDOW);
    expect(g.ratio).toBe(1.75);
    run(g, 28, WINDOW * 10);
    expect(g.ratio).toBe(1);
  });

  it('rises again only after a long run of quick frames, and ignores a hidden tab', () => {
    const g = new PixelRatioGovernor(2);
    run(g, 28, WINDOW);
    run(g, 8, WINDOW * (QUICK_WINDOWS - 1));
    expect(g.ratio).toBe(1.75);
    run(g, 8, WINDOW);
    expect(g.ratio).toBe(2);
    run(g, 5000, WINDOW * 3);
    expect(g.ratio).toBe(2);
  });
});
