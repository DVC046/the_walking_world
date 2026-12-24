import { BIG_AREA, MIN_BIG_WARNING_STEPS, MIN_WARNING_STEPS } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { circle, cone, inShape, isBig, line, minWarning, ring } from './shape';

describe('shapes', () => {
  it('a circle holds its edge and nothing past it', () => {
    const s = circle(2, 3, 1.5);
    expect(inShape(s, 2, 3)).toBe(true);
    expect(inShape(s, 3.5, 3)).toBe(true);
    expect(inShape(s, 3.51, 3)).toBe(false);
    expect(inShape(s, 3.9, 3, 0.4)).toBe(true);
  });

  it('a ring holds its band, not its hole', () => {
    const s = ring(0, 0, 2, 4);
    expect(inShape(s, 0, 0)).toBe(false);
    expect(inShape(s, 0, 1.9)).toBe(false);
    expect(inShape(s, 0, 3)).toBe(true);
    expect(inShape(s, -4, 0)).toBe(true);
    expect(inShape(s, 4.1, 0)).toBe(false);
    expect(inShape(s, 0, 1.8, 0.3)).toBe(true);
  });

  it('a line runs from its start toward its target, as wide as it says', () => {
    const s = line(0, 0, 10, 0, 6, 2);
    expect(inShape(s, 0, 0)).toBe(true);
    expect(inShape(s, 6, 1)).toBe(true);
    expect(inShape(s, 6.01, 0)).toBe(false);
    expect(inShape(s, -0.01, 0)).toBe(false);
    expect(inShape(s, 3, 1.01)).toBe(false);
    expect(inShape(s, 3, -1.3, 0.4)).toBe(true);
    // Toward its own place it points north.
    const north = line(1, 1, 1, 1, 3, 1);
    expect(inShape(north, 1, 3.5)).toBe(true);
    expect(inShape(north, 1, -0.5)).toBe(false);
  });

  it('a cone holds its angle and its radius', () => {
    const s = cone(0, 0, 0, 5, 4, 90); // north, ±45°
    expect(inShape(s, 0, 0)).toBe(true);
    expect(inShape(s, 0, 4)).toBe(true);
    expect(inShape(s, 2, 2.01)).toBe(true);
    expect(inShape(s, 2, 1.9)).toBe(false);
    expect(inShape(s, 0, -1)).toBe(false);
    expect(inShape(s, 0, 4.1)).toBe(false);
    // Just outside an edge, within a pad of it.
    expect(inShape(s, 2.3, 2, 0.3)).toBe(true);
    expect(inShape(s, 3, 1, 0.3)).toBe(false);
  });

  it('a cone wider than a half turn holds what is behind its edges', () => {
    const s = cone(0, 0, 0, 1, 3, 270); // north, ±135°
    expect(inShape(s, 2, 0)).toBe(true);
    expect(inShape(s, 1, -0.9)).toBe(true);
    expect(inShape(s, 0, -2)).toBe(false);
    expect(inShape(cone(0, 0, 0, 1, 3, 360), 0, -2)).toBe(true);
  });

  it(`a shape reaching past ${BIG_AREA} m across is big and warns for a second`, () => {
    expect(isBig(circle(0, 0, BIG_AREA))).toBe(false);
    expect(minWarning(circle(0, 0, BIG_AREA))).toBe(MIN_WARNING_STEPS);
    expect(minWarning(circle(0, 0, BIG_AREA + 0.1))).toBe(MIN_BIG_WARNING_STEPS);
    expect(minWarning(line(0, 0, 1, 0, 20, 2))).toBe(MIN_WARNING_STEPS);
    expect(minWarning(line(0, 0, 1, 0, 2, 7))).toBe(MIN_BIG_WARNING_STEPS);
    expect(minWarning(cone(0, 0, 1, 0, 5, 30))).toBe(MIN_BIG_WARNING_STEPS);
    expect(minWarning(ring(0, 0, 3, 4))).toBe(MIN_BIG_WARNING_STEPS);
  });
});
