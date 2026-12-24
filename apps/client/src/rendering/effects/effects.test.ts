import { describe, expect, it } from 'vitest';
import { HURT_EDGE_STEPS, hurtEdge, scatter } from './feed';
import { ParticlePool } from './pool';
import { isHarm, warningFill } from './telegraph';

describe('a warning on the ground', () => {
  const attack = { warned: 10, strikeAt: 40, struck: false };

  it('is whole in shape from its first step and fills toward the strike, gone when the hit lands', () => {
    expect(warningFill(attack, 9)).toBe(0);
    expect(warningFill(attack, 10)).toBe(0);
    expect(warningFill(attack, 25)).toBeCloseTo(0.5, 9);
    expect(warningFill(attack, 39.9)).toBeGreaterThan(0.99);
    expect(warningFill(attack, 40)).toBe(-1);
    expect(warningFill({ ...attack, struck: true }, 20)).toBe(-1);
  });

  it('is ember for a Hollow or for harm to the Wayfarer, teal for the colossus', () => {
    expect(isHarm({ owner: 3, damage: 0 })).toBe(true);
    expect(isHarm({ owner: -1, damage: 6 })).toBe(true);
    expect(isHarm({ owner: -1, damage: 0 })).toBe(false);
  });
});

describe('the hurt edge', () => {
  it('flashes whole on the hit and fades over its steps', () => {
    expect(hurtEdge(100, 100)).toBe(1);
    expect(hurtEdge(100 + HURT_EDGE_STEPS / 2, 100)).toBeCloseTo(0.5, 9);
    expect(hurtEdge(100 + HURT_EDGE_STEPS, 100)).toBe(0);
    expect(hurtEdge(50, Number.NEGATIVE_INFINITY)).toBe(0);
  });
});

describe('the particle pool', () => {
  it('never grows: a full pool reuses the slot nearest its end', () => {
    const pool = new ParticlePool(2);
    pool.spawn(0, 0, 0, 0, 0, 0, 1, 1);
    pool.spawn(0, 0, 0, 0, 0, 0, 2, 1);
    expect(pool.live).toBe(2);
    expect(pool.spawn(5, 0, 0, 0, 0, 0, 3, 1)).toBe(0);
    expect(pool.live).toBe(2);
    expect(pool.x[0]).toBe(5);
  });

  it('moves the live particles, keeps them over the ground and frees them at their end', () => {
    const pool = new ParticlePool(4);
    pool.spawn(0, 1, 0, 1, 0, 0, 1, 1);
    pool.update(0.5, 10, 0);
    expect(pool.x[0]).toBeCloseTo(0.5, 6);
    expect(pool.y[0]).toBe(0);
    expect(pool.done(0)).toBeCloseTo(0.5, 6);
    pool.update(0.6, 10, 0);
    expect(pool.live).toBe(0);
    expect(pool.done(0)).toBe(1);
  });

  it('scatters the same way for the same event', () => {
    for (let n = 0; n < 50; n++) {
      expect(scatter(n)).toBeGreaterThanOrEqual(0);
      expect(scatter(n)).toBeLessThan(1);
      expect(scatter(n)).toBe(scatter(n));
    }
  });
});
