import { describe, expect, it } from 'vitest';
import { COLOSSUS_CLEARANCE, embers, PLAIN, pillars, WAYFARER } from './layout';

describe('the title diorama', () => {
  it('is the same every time, and stays on the plain', () => {
    expect(pillars()).toEqual(pillars());
    expect(embers()).toEqual(embers());
    for (const p of [...pillars(), ...embers()]) expect(Math.hypot(p.x, p.z)).toBeLessThan(PLAIN);
  });

  it('keeps the colossus and the Wayfarer clear of the ruins', () => {
    for (const p of pillars()) {
      expect(Math.abs(p.x)).toBeGreaterThan(COLOSSUS_CLEARANCE);
      expect(Math.hypot(p.x - WAYFARER.x, p.z - WAYFARER.z)).toBeGreaterThan(2);
    }
  });
});
