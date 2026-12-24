import { describe, expect, it } from 'vitest';
import { BLOCK, fieldBoxes, WALK_RADIUS, walkerAt } from './field';
import { MOTE_BOX, motePosition, motes, SKIES } from './sky';

describe('the sky', () => {
  it('has a low sun, and a darker gate', () => {
    for (const look of Object.values(SKIES)) {
      const [x, y, z] = look.sunDirection;
      const elevation = Math.atan2(y, Math.hypot(x, z));
      expect(elevation).toBeGreaterThan(0.25);
      expect(elevation).toBeLessThan(0.6);
      expect(look.fog.far).toBeGreaterThan(look.fog.near);
    }
    expect(SKIES.gate.ambient).toBeLessThan(SKIES.dusk.ambient);
  });

  it('keeps every mote in its box round the view, whenever and wherever', () => {
    const at = { x: 0, y: 0, z: 0 };
    for (const kind of ['ash', 'embers'] as const) {
      for (const m of motes(kind)) {
        for (const [t, cx, cz] of [
          [0, 0, 0],
          [37.5, 12, -40],
          [600, -300, 5],
        ] as const) {
          motePosition(m, t, cx, cz, at);
          expect(Math.abs(at.x - cx)).toBeLessThanOrEqual(MOTE_BOX.width / 2);
          expect(Math.abs(at.z - cz)).toBeLessThanOrEqual(MOTE_BOX.depth / 2);
          expect(at.y).toBeGreaterThanOrEqual(0);
          expect(at.y).toBeLessThanOrEqual(MOTE_BOX.height);
        }
      }
    }
    expect(motes('ash')).toEqual(motes('ash'));
  });
});

describe('the showcase field', () => {
  it('puts every slot in, and nothing on the block or the walker’s ring', () => {
    const boxes = fieldBoxes();
    expect(new Set(boxes.map((b) => b.slot)).size).toBe(26);
    for (const b of boxes) {
      expect(Math.abs(b.x) < BLOCK.width / 2 + 1 && Math.abs(b.z) < BLOCK.depth / 2 + 1).toBe(false);
      expect(Math.abs(Math.hypot(b.x, b.z) - WALK_RADIUS)).toBeGreaterThan(1.2);
    }
    expect(Math.hypot(walkerAt(42).x, walkerAt(42).z)).toBeCloseTo(WALK_RADIUS);
  });
});
