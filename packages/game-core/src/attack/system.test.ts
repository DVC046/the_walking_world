// The warning rule (docs/game/07-fairness.md#the-floors): thousands of steps of random input under random attacks,
// some asking for warnings below the floor, and no hit without a warning of 30 steps (60 for a big area) before it,
// no hit outside the shape that was shown, no hit over the cap or inside the mercy; equal runs, equal hashes.
import { Rng } from '@ww/shared';
import {
  type Attack,
  BIG_AREA,
  MAX_HIT_DAMAGE,
  MIN_BIG_WARNING_STEPS,
  MIN_WARNING_STEPS,
} from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { TEST_WAYFARER, testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { runSteps, step } from '../step';
import { createWorld, type World } from '../world';
import { planAttack } from './plan';
import { circle, cone, inShape, line, ring, type Shape } from './shape';
import { cancelAttack, isAttacking, startAttack } from './system';

const spec = (shape: Shape, warn: number, damage = 10) => ({
  owner: 0,
  shape,
  warn,
  rest: warn,
  damage,
  colossusDamage: 0,
  knockback: 0,
});

describe('attacks', () => {
  it('warn with their shape at once, strike on the step the warning ends, rest, then end', () => {
    const world = createWorld(testOptions());
    const { x, z } = world.wayfarer;
    const a = startAttack(world, { ...spec(circle(x, z, 1), 40), rest: 50 });
    expect(world.events).toEqual([
      { type: 'warned', step: 0, x, z, subject: a.id, amount: 40, shape: circle(x, z, 1) },
    ]);
    runSteps(world, 40, () => NEUTRAL_FRAME);
    expect(world.wayfarer.health).toBe(100);
    step(world, NEUTRAL_FRAME); // step 40
    expect(world.events.map((e) => e.type)).toEqual(['struck', 'wayfarer_hurt']);
    expect(world.wayfarer.health).toBe(90);
    expect(isAttacking(world, 0)).toBe(true);
    runSteps(world, 49, () => NEUTRAL_FRAME);
    expect(isAttacking(world, 0)).toBe(true);
    step(world, NEUTRAL_FRAME); // step 90: the rest is over
    expect(isAttacking(world, 0)).toBe(false);
  });

  it('lengthen a warning below the floor, and a rest below the warning', () => {
    const world = createWorld(testOptions());
    expect(startAttack(world, spec(circle(0, 0, 1), 5)).strikeAt).toBe(MIN_WARNING_STEPS);
    const big = startAttack(world, { ...spec(circle(0, 0, BIG_AREA + 1), 10), rest: 0 });
    expect(big.strikeAt).toBe(MIN_BIG_WARNING_STEPS);
    expect(big.endsAt).toBe(2 * MIN_BIG_WARNING_STEPS);
    // One that hurts nobody still warns half a second.
    expect(startAttack(world, spec(circle(0, 0, 9), 0, 0)).strikeAt).toBe(MIN_WARNING_STEPS);
  });

  it('miss a Wayfarer who stepped out of the shape, and never strike once cancelled', () => {
    const world = createWorld(testOptions());
    const { x, z } = world.wayfarer;
    startAttack(world, spec(circle(x, z, 1), 30));
    const cancelled = startAttack(world, spec(circle(x, z, 1), 30));
    cancelAttack(world, cancelled.id);
    world.wayfarer.x = x + 1.01;
    runSteps(world, 31, () => NEUTRAL_FRAME);
    expect(world.wayfarer.health).toBe(100);
  });

  it('hit the colossus where its body reaches into the shape: the named zone, else its legs at a foot', () => {
    const world = createWorld(testOptions());
    const foot = world.colossus.feet[2]; // standing for the next 30 steps
    if (!foot) throw new Error('no foot');
    startAttack(world, { ...spec(circle(foot.x, foot.z, 2), 30, 0), colossusDamage: 50 });
    startAttack(world, { ...spec(circle(foot.x, foot.z, 2), 30, 0), colossusDamage: 50, zone: 'back' });
    startAttack(world, { ...spec(circle(foot.x + 30, foot.z, 0.5), 30, 0), colossusDamage: 50 });
    runSteps(world, 31, () => NEUTRAL_FRAME);
    const zones = world.colossus.zones;
    expect(zones.map((z) => z.maxIntegrity - z.integrity)).toEqual([40, 40, 0]);
    expect(world.colossus.vitality).toBe(world.colossus.maxVitality - 80);
  });

  it('take their shape from the data by kind', () => {
    const base = { damage: 10, colossusDamage: 20, warn: 30, knockback: 0.8, cooldown: 60 };
    const bite: Attack = { kind: 'bite', ...base, reach: 1, lunge: 2 };
    expect(planAttack(bite, 0, 0, 5, 0).shape).toEqual(line(0, 0, 5, 0, 3, 2));
    const spit: Attack = { kind: 'spit', ...base, range: 6, speed: 6, radius: 0.8, projectile: 0.25 };
    const s = planAttack(spit, 0, 0, 0, 10);
    expect(s.shape).toMatchObject({ kind: 'circle', x: 0, z: 6 });
    expect(s.warn).toBe(30 + 60); // six metres at six a second
    const leap: Attack = {
      kind: 'leap',
      damage: 12,
      warn: 60,
      range: 5,
      radius: 3.5,
      knockback: 0.8,
      cooldown: 90,
    };
    expect(planAttack(leap, 0, 0, 3, 4).shape).toEqual(circle(3, 4, 3.5));
    const scream: Attack = { kind: 'scream', radius: 8, speed: 1.5, lasts: 120, warn: 30, cooldown: 300 };
    expect(planAttack(scream, 1, 1, 9, 9)).toMatchObject({
      damage: 0,
      colossusDamage: 0,
      shape: circle(1, 1, 8),
    });
    const maul: Attack = {
      kind: 'maul',
      zone: 'legs',
      colossusDamage: 200,
      stability: 80,
      radius: 1.5,
      warn: 90,
      cooldown: 180,
    };
    expect(planAttack(maul, 0, 0, 4, 4, 2, 'test_enemy')).toMatchObject({
      owner: 2,
      ref: 'test_enemy',
      zone: 'legs',
      damage: 0,
    });
  });
});

/** Random input: a new stick and aim every few steps. */
function wander(rng: Rng): () => InputFrame {
  let current: InputFrame = NEUTRAL_FRAME;
  return () => {
    if (rng.chance(0.08)) current = { ...NEUTRAL_FRAME, x: rng.int(-127, 127), y: rng.int(-127, 127) };
    return current;
  };
}

const KINDS: readonly Attack['kind'][] = ['bite', 'charge', 'spit', 'leap', 'ring'];

/** A random attack near the Wayfarer, aimed at it or near it; warnings from 0 up, often below the floor. */
function randomAttack(rng: Rng, world: World): void {
  const w = world.wayfarer;
  const ax = w.x + rng.range(-6, 6);
  const az = w.z + rng.range(-6, 6);
  const tx = w.x + rng.range(-1.5, 1.5);
  const tz = w.z + rng.range(-1.5, 1.5);
  const warn = rng.int(0, 90);
  const damage = rng.int(1, 60);
  const roll = rng.int(0, KINDS.length + 1);
  if (roll === KINDS.length) {
    startAttack(world, {
      ...spec(cone(ax, az, tx, tz, rng.range(1, 7), rng.range(20, 200)), warn, damage),
      knockback: 0.8,
    });
    return;
  }
  if (roll === KINDS.length + 1) {
    const outer = rng.range(1, 6);
    startAttack(world, { ...spec(ring(tx, tz, rng.range(0, outer), outer), warn, damage), knockback: 0.8 });
    return;
  }
  const base = {
    damage: Math.min(damage, MAX_HIT_DAMAGE),
    colossusDamage: 5,
    warn,
    knockback: 0.8,
    cooldown: warn,
  };
  const kind = KINDS[roll];
  const data: Attack =
    kind === 'bite'
      ? { kind, ...base, reach: rng.range(0.5, 1.5), lunge: rng.range(0, 3) }
      : kind === 'charge'
        ? { kind, ...base, length: rng.range(2, 12), width: rng.range(0.8, 8), speed: 10 }
        : kind === 'spit'
          ? { kind, ...base, range: rng.range(3, 10), speed: rng.range(4, 12), radius: 0.8, projectile: 0.25 }
          : kind === 'leap'
            ? {
                kind,
                damage: base.damage,
                warn,
                range: rng.range(2, 8),
                radius: rng.range(0.8, 5),
                knockback: 0.8,
                cooldown: warn,
              }
            : {
                kind: 'ring',
                damage: base.damage,
                warn,
                radius: rng.range(1, 6),
                knockback: 0.8,
                cooldown: warn,
              };
  startAttack(world, planAttack(data, ax, az, tx, tz, rng.int(0, 20)));
}

interface Tally {
  hits: number;
  misses: number;
  hash: string;
}

/** Plays `steps` steps of random input under random attacks, holding every hit to the floors. */
function play(seed: string, steps: number): Tally {
  const world = createWorld(testOptions(seed));
  const rng = new Rng(`${seed}/attacks`);
  const frames = wander(new Rng(`${seed}/input`));
  const shown = new Map<number, { step: number; shape: Shape }>();
  let hits = 0;
  let struck = 0;
  let lastHurt = -Infinity;
  for (let i = 0; i < steps; i++) {
    if (rng.chance(0.15)) randomAttack(rng, world);
    // Keep the Wayfarer standing, so the test runs to its end.
    if (world.wayfarer.health < 40) world.wayfarer.health = 100;
    for (const e of world.events)
      if (e.type === 'warned' && e.shape) shown.set(e.subject ?? -1, { step: e.step, shape: e.shape });
    step(world, frames());
    for (const e of world.events) {
      if (e.type === 'warned' && e.shape) shown.set(e.subject ?? -1, { step: e.step, shape: e.shape });
      if (e.type === 'struck') struck++;
      if (e.type !== 'wayfarer_hurt') continue;
      hits++;
      const warning = shown.get(e.subject ?? -1);
      expect(warning, `hit at step ${e.step} by attack ${e.subject} with no warning`).toBeDefined();
      if (!warning) continue;
      const r = warning.shape.kind === 'line' ? warning.shape.width / 2 : warning.shape.radius;
      const floor = r > BIG_AREA ? MIN_BIG_WARNING_STEPS : MIN_WARNING_STEPS;
      expect(e.step - warning.step, `attack ${e.subject} warned too short`).toBeGreaterThanOrEqual(floor);
      expect(inShape(warning.shape, e.x, e.z), `attack ${e.subject} hit outside its shape`).toBe(true);
      expect(e.amount ?? 0).toBeLessThanOrEqual(MAX_HIT_DAMAGE);
      expect(e.step - lastHurt).toBeGreaterThan(TEST_WAYFARER.mercy);
      lastHurt = e.step;
    }
  }
  return { hits, misses: struck - hits, hash: hashWorld(world) };
}

describe('the warning rule, under random input and random attacks', () => {
  it('finds no hit without its warning, none outside its shape, none over the cap or in the mercy', () => {
    for (const seed of ['a', 'b', 'c']) {
      const tally = play(seed, 4000);
      // Not vacuous: plenty hit, plenty missed.
      expect(tally.hits).toBeGreaterThan(30);
      expect(tally.misses).toBeGreaterThan(30);
    }
  });

  it('gives equal hashes for equal runs, another for another seed', () => {
    expect(play('same', 2000).hash).toBe(play('same', 2000).hash);
    expect(play('same', 2000).hash).not.toBe(play('other', 2000).hash);
  });
});
