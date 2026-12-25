import { addProjectile, createProjectiles } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { HASTE_FADE, hasteGlow, spitters } from './screamer';

describe('the Screamer on screen', () => {
  it('warms a body while a scream hastens it, fading before the haste ends', () => {
    const t = { haste: new Float64Array([1.2, 1]), hasteUntil: new Int32Array([300, -1]) };
    expect(hasteGlow(t, 0, 100)).toBeGreaterThan(0.4);
    expect(hasteGlow(t, 0, 300 - HASTE_FADE / 2)).toBeLessThan(0.55);
    expect(hasteGlow(t, 0, 301)).toBe(0);
    expect(hasteGlow(t, 1, 100)).toBe(0);
  });

  it('finds the bodies winding up a spit (still in their mouth), the living only', () => {
    const p = createProjectiles(4);
    addProjectile(p, {
      attack: 1,
      owner: 2,
      x: 0,
      z: 0,
      toX: 5,
      toZ: 0,
      launchAt: 50,
      landAt: 90,
      radius: 0.25,
    });
    addProjectile(p, {
      attack: 2,
      owner: 3,
      x: 0,
      z: 0,
      toX: 5,
      toZ: 0,
      launchAt: 10,
      landAt: 60,
      radius: 0.25,
    });
    addProjectile(p, {
      attack: 3,
      owner: 1,
      x: 0,
      z: 0,
      toX: 5,
      toZ: 0,
      launchAt: 50,
      landAt: 90,
      radius: 0.25,
    });
    const out = [-1, -1, -1];
    expect(spitters(p, { used: new Uint8Array([1, 0, 1, 1]) }, 20, out)).toBe(1);
    expect(out[0]).toBe(2);
  });
});
