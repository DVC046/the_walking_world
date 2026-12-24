import { describe, expect, it } from 'vitest';
import type { ZoneLook } from '../../game/projection';
import {
  bandOf,
  type EdgePlace,
  edgePlace,
  LINE_STEPS,
  lineShown,
  onScreen,
  toPixels,
  ZONE_FLASH,
  zoneShown,
} from './look';

const zone = (over: Partial<ZoneLook> = {}): ZoneLook => ({
  zone: 'arms',
  integrity: 400,
  max: 400,
  broken: false,
  hitAt: -1,
  ...over,
});

describe('the HUD looks', () => {
  it('reads a zone whole, worn under half, broken, and lit for a moment after a hit', () => {
    expect(zoneShown(zone(), 100)).toEqual({ state: 'whole', hit: false });
    expect(zoneShown(zone({ integrity: 199 }), 100).state).toBe('worn');
    expect(zoneShown(zone({ integrity: 0, broken: true }), 100).state).toBe('broken');
    expect(zoneShown(zone({ hitAt: 100 }), 100 + ZONE_FLASH - 1).hit).toBe(true);
    expect(zoneShown(zone({ hitAt: 100 }), 100 + ZONE_FLASH).hit).toBe(false);
  });

  it('shows the encounter line for its while, then not', () => {
    const line = { key: 'encounter.x.y', at: 50 };
    expect(lineShown({ line: null, step: 0 })).toBeNull();
    expect(lineShown({ line, step: 50 + LINE_STEPS - 1 })).toBe(line);
    expect(lineShown({ line, step: 50 + LINE_STEPS })).toBeNull();
  });

  it('names the band by the Wake', () => {
    const wake = { radius: 14, far: 45 };
    expect(bandOf(14, wake)).toBe('wake');
    expect(bandOf(20, wake)).toBe('explore');
    expect(bandOf(46, wake)).toBe('far');
  });

  it('puts a marker on a point inside, at the edge toward a point outside', () => {
    const rect = { left: 0, top: 100, right: 400, bottom: 500 };
    const out: EdgePlace = { x: 0, y: 0, angle: 0, inside: false };
    edgePlace(200, 300, rect, 20, out);
    expect(out).toMatchObject({ x: 200, y: 300, inside: true });
    // Straight up from the centre (200, 300): at the top edge less the half size.
    edgePlace(200, -1000, rect, 20, out);
    expect(out.inside).toBe(false);
    expect(out.x).toBeCloseTo(200);
    expect(out.y).toBeCloseTo(120);
    expect(out.angle).toBeCloseTo(-Math.PI / 2);
    // Far to the right and a little down: on the right edge, inside the rectangle.
    edgePlace(5000, 400, rect, 20, out);
    expect(out.x).toBeCloseTo(380);
    expect(out.y).toBeGreaterThan(300);
    expect(out.y).toBeLessThan(310);
  });

  it('turns device units into pixels and knows the screen', () => {
    expect(toPixels(-1, 1, 390, 844)).toEqual({ x: 0, y: 0 });
    expect(toPixels(1, -1, 390, 844)).toEqual({ x: 390, y: 844 });
    expect(onScreen(0.5, -0.5, true)).toBe(true);
    expect(onScreen(0.5, -0.5, false)).toBe(false);
    expect(onScreen(0.97, 0, true, 0.06)).toBe(false);
  });
});
