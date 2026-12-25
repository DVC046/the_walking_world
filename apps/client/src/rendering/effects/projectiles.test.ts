import { addProjectile, createProjectiles, PROJECTILE_END } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import {
  burstFade,
  burstGrow,
  burstPhase,
  END_STEPS,
  endLook,
  inMouth,
  LAND_Y,
  landingGlow,
  MOUTH_Y,
  type Point,
  shotAt,
} from './projectiles';

const spit = () => {
  const t = createProjectiles(4);
  addProjectile(t, {
    attack: 1,
    owner: 0,
    x: 0,
    z: 0,
    toX: 10,
    toZ: 0,
    launchAt: 40,
    landAt: 100,
    radius: 0.25,
  });
  t.fromX[0] = 0;
  t.fromZ[0] = 0;
  return t;
};

describe('a spit on screen', () => {
  it('sits in its owner mouth until the launch, its trail not yet there', () => {
    const t = spit();
    const p: Point = { x: 0, y: 0, z: 0 };
    expect(shotAt(t, 0, 20, 0, p)).toBe(true);
    expect(p.y).toBe(MOUTH_Y);
    expect(shotAt(t, 0, 20, 3, p)).toBe(false);
    expect(inMouth(t, 0, 39.5)).toBe(true);
    expect(inMouth(t, 0, 40)).toBe(false);
  });

  it('flies its line in an arc and comes down on the landing circle as it lands', () => {
    const t = spit();
    const p: Point = { x: 0, y: 0, z: 0 };
    shotAt(t, 0, 70, 0, p);
    expect(p.x).toBeCloseTo(5);
    expect(p.y).toBeGreaterThan(MOUTH_Y);
    shotAt(t, 0, 100, 0, p);
    expect(p.x).toBeCloseTo(10);
    expect(p.y).toBeCloseTo(LAND_Y);
  });

  it('glows its landing ring from the warning start, stronger toward the strike, gone once landed', () => {
    expect(landingGlow(0, 100, 0)).toBeGreaterThan(0);
    expect(landingGlow(0, 100, 99)).toBeGreaterThan(landingGlow(0, 100, 1));
    expect(landingGlow(0, 100, 100)).toBe(0);
  });

  it('ends as a splash, sparks or a cut; one lost with its owner simply goes', () => {
    expect(endLook(PROJECTILE_END.landed)).toBe('splash');
    expect(endLook(PROJECTILE_END.wall)).toBe('spark');
    expect(endLook(PROJECTILE_END.colossus)).toBe('spark');
    expect(endLook(PROJECTILE_END.cut)).toBe('cut');
    expect(endLook(PROJECTILE_END.lost)).toBeNull();
  });

  it('runs a burst out over its steps, then it is gone', () => {
    expect(burstPhase(-1)).toBe(-1);
    expect(burstPhase(END_STEPS)).toBe(-1);
    expect(burstPhase(END_STEPS / 2)).toBeCloseTo(0.5);
    expect(burstGrow(0)).toBe(0);
    expect(burstFade(0)).toBe(1);
    expect(burstGrow(0.99)).toBeGreaterThan(0.99);
  });
});
