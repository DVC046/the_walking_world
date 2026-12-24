import { MAX_HIT_DAMAGE } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  type Blow,
  dealtDamage,
  hitColossus,
  hitTarget,
  hurtWayfarer,
  KNOCKBACK_STEPS,
  knockDistance,
  pushWayfarer,
} from './damage';
import { TEST_WAYFARER, testOptions } from './fixtures';
import { NEUTRAL_FRAME } from './input';
import { runSteps, step } from './step';
import { createWorld, type World } from './world';

const blow = (amount: number, x = 12, z = 4, knockback = 0): Blow => ({ amount, x, z, knockback, source: 7 });
const types = (world: World) => world.events.map((e) => e.type);

describe('the damage path', () => {
  it('armour takes its share, a multiplier the rest; whole numbers, at least 1 when anything is left', () => {
    expect(dealtDamage(10)).toBe(10);
    expect(dealtDamage(10, 0.2)).toBe(8);
    expect(dealtDamage(10, 0.2, 0.5)).toBe(4);
    expect(dealtDamage(1, 0.8, 0.5)).toBe(1);
    expect(dealtDamage(0, 0)).toBe(0);
    expect(dealtDamage(-5)).toBe(0);
    expect(knockDistance(2, 0.25)).toBe(1.5);
    expect(knockDistance(2, 1)).toBe(0);
  });

  it(`caps a hit on the Wayfarer at ${MAX_HIT_DAMAGE}, then refuses hits for its mercy`, () => {
    const world = createWorld(testOptions());
    expect(hurtWayfarer(world, blow(80))).toBe(MAX_HIT_DAMAGE);
    expect(world.wayfarer.health).toBe(100 - MAX_HIT_DAMAGE);
    const hurt = world.events.find((e) => e.type === 'wayfarer_hurt');
    expect(hurt).toMatchObject({
      subject: 7,
      amount: MAX_HIT_DAMAGE,
      x: world.wayfarer.x,
      z: world.wayfarer.z,
    });
    for (let i = 0; i < TEST_WAYFARER.mercy; i++) {
      step(world, NEUTRAL_FRAME);
      expect(hurtWayfarer(world, blow(10))).toBe(0);
    }
    step(world, NEUTRAL_FRAME);
    expect(hurtWayfarer(world, blow(10))).toBe(10);
  });

  it('falls once at no health, and a fallen Wayfarer takes no more', () => {
    const world = createWorld(testOptions());
    world.wayfarer.health = 20;
    expect(hurtWayfarer(world, blow(30))).toBe(20);
    expect(world.wayfarer.health).toBe(0);
    expect(types(world)).toEqual(['wayfarer_hurt', 'wayfarer_fell']);
    world.wayfarer.mercyUntil = -1;
    expect(hurtWayfarer(world, blow(30))).toBe(0);
  });

  it('knocks the Wayfarer away from the blow over a few steps, and stops at a wall', () => {
    const world = createWorld(testOptions());
    world.wayfarer.x = 6;
    world.wayfarer.z = 8;
    hurtWayfarer(world, blow(5, 6, 6, 1.2));
    runSteps(world, KNOCKBACK_STEPS, () => NEUTRAL_FRAME);
    expect(world.wayfarer.z).toBeCloseTo(9.2, 6);
    expect(world.wayfarer.x).toBeCloseTo(6, 6);
    expect(world.wayfarer.knockSteps).toBe(0);

    // A wall at x < 4: shoved west from x = 5, it stops with its radius clear of it.
    world.wayfarer.x = 5;
    world.wayfarer.mercyUntil = -1;
    hurtWayfarer(world, blow(5, 7, world.wayfarer.z, 3));
    runSteps(world, KNOCKBACK_STEPS, () => NEUTRAL_FRAME);
    expect(world.wayfarer.x).toBeGreaterThanOrEqual(4 + TEST_WAYFARER.radius);
    expect(world.wayfarer.x).toBeLessThan(4.5);
  });

  it('the colossus pushes and never hurts', () => {
    const world = createWorld(testOptions());
    const { x, z } = world.wayfarer;
    pushWayfarer(world, x - 1, z, 2);
    runSteps(world, KNOCKBACK_STEPS, () => NEUTRAL_FRAME);
    expect(world.wayfarer.x).toBeCloseTo(x + 2, 6);
    expect(world.wayfarer.health).toBe(world.wayfarer.maxHealth);
    expect(world.wayfarer.mercyUntil).toBe(-1);
  });

  it("takes the colossus's armour, its vitality and the zone's integrity; a zone breaks once", () => {
    const world = createWorld(testOptions());
    const c = world.colossus;
    expect(hitColossus(world, blow(100), 'back')).toBe(80);
    expect(c.vitality).toBe(c.maxVitality - 80);
    expect(c.zones.find((z) => z.zone === 'back')?.integrity).toBe(350 - 80);
    expect(world.events.at(-1)).toMatchObject({ type: 'zone_hit', subject: 1, amount: 80, ref: 'back' });

    world.events.length = 0;
    hitColossus(world, blow(1000), 'back');
    hitColossus(world, blow(1000), 'back');
    expect(types(world)).toEqual(['zone_hit', 'zone_broken', 'zone_hit']);
    expect(c.zones[1]).toMatchObject({ integrity: 0, broken: true });

    // A zone it does not have, or none: vitality only.
    const before = c.vitality;
    world.events.length = 0;
    hitColossus(world, blow(10), 'arms');
    expect(c.vitality).toBe(before - 8);
    expect(world.events[0]).toMatchObject({ type: 'zone_hit', subject: -1 });
  });

  it('hits a Hollow without cap or mercy, and says so with `hit`', () => {
    const world = createWorld(testOptions());
    const hollow = { health: 120 };
    expect(hitTarget(world, hollow, 3, 1, 2, 90, { ref: 'test_enemy' })).toBe(90);
    expect(hitTarget(world, hollow, 3, 1, 2, 90)).toBe(30);
    expect(hollow.health).toBe(0);
    expect(world.events.map((e) => [e.type, e.subject, e.amount])).toEqual([
      ['hit', 3, 90],
      ['hit', 3, 30],
    ]);
  });
});
