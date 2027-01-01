import { describe, expect, it } from 'vitest';
import { cover, keyArtFor } from './layout';

describe("the title's painting", () => {
  it('takes the upright cut for an upright window', () => {
    const upright = keyArtFor(true);
    const wide = keyArtFor(false);
    expect(upright.height).toBeGreaterThan(upright.width);
    expect(wide.width).toBeGreaterThan(wide.height);
    expect(upright.src).not.toBe(wide.src);
  });

  it('covers every screen without stretching, held inside the picture', () => {
    for (const [w, h] of [
      [390, 844],
      [360, 640],
      [844, 390],
      [820, 1180],
      [1440, 900],
      [2560, 1080],
    ] as const) {
      const art = keyArtFor(h >= w);
      const c = cover(w, h, art);
      expect((c.width * art.width) / (c.height * art.height)).toBeCloseTo(w / h, 6);
      expect(Math.max(c.width, c.height)).toBe(1);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.width).toBeLessThanOrEqual(1 + 1e-9);
      expect(c.y + c.height).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});
