// The blade swings by itself (docs/game/03-wayfarer.md#the-weapon): range and arc edges, the max count, the rest
// between swings, the sticky target, the facing, the critical rate over 10,000 swings, equal hashes for equal runs.
import { datan2, Rng } from '@ww/shared';
import type { Weapon } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, TEST_WAYFARER, testOptions } from '../fixtures';
import { Hasher, hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { step } from '../step';
import { createWorld, type World } from '../world';
import {
  chooseTarget,
  createWeaponState,
  hashWeapon,
  runWeapon,
  type WeaponState,
  type WeaponTargets,
} from './weapon';

/** The blade's numbers (docs/game/03-wayfarer.md#the-weapon) under a test id. */
const TEST_WEAPON: Weapon = {
  id: 'test_weapon',
  name: 'weapon.test.name',
  hint: 'weapon.test.hint',
  attack: { kind: 'arc', range: 2.2, arc: 120, damage: 12, every: 36, maxTargets: 4 },
  critChance: 0.05,
  critMul: 1.75,
  asset: 'test_weapon',
};

const R = TEST_WAYFARER.radius;
const RANGE = 2.2;

function makeWorld(seed: string | number = 'blade', weapon: Weapon = TEST_WEAPON): World {
  const options = testOptions(seed);
  return createWorld({ ...options, content: { ...TEST_CONTENT, weapons: { [weapon.id]: weapon } } });
}

interface Body {
  x: number;
  z: number;
  r?: number;
  h?: number;
  armour?: number;
}

/** A table of bodies placed relative to the Wayfarer. */
function table(
  world: World,
  bodies: Body[],
): WeaponTargets & { x: Float64Array; z: Float64Array; health: Float64Array } {
  const w = world.wayfarer;
  return {
    count: bodies.length,
    x: Float64Array.from(bodies, (b) => w.x + b.x),
    z: Float64Array.from(bodies, (b) => w.z + b.z),
    radius: Float64Array.from(bodies, (b) => b.r ?? 0),
    health: Float64Array.from(bodies, (b) => b.h ?? 1000),
    armour: Float64Array.from(bodies, (b) => b.armour ?? 0),
  };
}

/** A body at `distance` m from the Wayfarer's centre, `degrees` clockwise from north. */
function at(distance: number, degrees: number, r = 0, h = 1000): Body {
  const a = (degrees * Math.PI) / 180;
  return { x: Math.sin(a) * distance, z: Math.cos(a) * distance, r, h };
}

function swingOnce(world: World, targets: WeaponTargets, frame: InputFrame = NEUTRAL_FRAME): number[] {
  const state = createWeaponState(world);
  return runWeapon(world, frame, state, targets);
}

describe('the weapon', () => {
  it('takes its numbers from the data, and refuses a Wayfarer whose weapon is missing', () => {
    const world = makeWorld();
    expect(createWeaponState(world)).toMatchObject({ def: TEST_WEAPON, cooldown: 0, target: -1, swings: 0 });
    expect(() => createWeaponState(makeWorld('x', { ...TEST_WEAPON, id: 'other_weapon' }))).toThrow(
      /test_weapon/,
    );
  });

  it('reaches its range from the Wayfarer’s edge to the body’s edge, and not past it', () => {
    const world = makeWorld();
    const inside = table(world, [at(R + RANGE + 0.5 - 0.001, 0, 0.5)]);
    expect(swingOnce(world, inside)).toEqual([0]);
    const outside = table(world, [at(R + RANGE + 0.5 + 0.001, 0, 0.5)]);
    expect(swingOnce(world, outside)).toEqual([]);
    expect(world.events.filter((e) => e.type === 'swung')).toHaveLength(1);
  });

  it('hits what the arc reaches round the target: 60° either side, a body’s edge enough', () => {
    const world = makeWorld();
    const targets = table(world, [
      at(1, 0), // the target
      at(2, 59), // inside the arc
      at(2, -59),
      at(2, 61), // outside, a point
      at(2, 65, 0.5), // outside by its centre, but its edge is in
      at(2, 90, 0.5), // too far round
      at(2, 180), // behind
    ]);
    expect(swingOnce(world, targets).sort()).toEqual([0, 1, 2, 4]);
  });

  it('hits at most its max: the target first, then the nearest, ties by index', () => {
    const world = makeWorld();
    const targets = table(world, [
      { x: 0, z: 2 },
      { x: 0.5, z: 1 },
      { x: 0, z: 1.25 },
      { x: -0.5, z: 1 },
      { x: 0, z: 0.75 }, // the nearest: the target
      { x: 1.5, z: 0.5 }, // outside the arc
    ]);
    // The target, then the two at 1.12 m (by index), then 1.25 m; the fifth in the arc is one too many.
    expect(swingOnce(world, targets)).toEqual([4, 1, 3, 2]);
  });

  it('deals its damage through the damage path: armour, a hit each, the swing with its shape', () => {
    const world = makeWorld();
    const targets = table(world, [
      { ...at(1, 0), h: 10 },
      { ...at(1.5, 20), armour: 0.5 },
    ]);
    const state = createWeaponState(world);
    // The first draw from the world's `crit` stream decides the swing (the rate is checked below).
    const crit = new Rng(`${world.seed}/crit`).next() < TEST_WEAPON.critChance;
    runWeapon(world, NEUTRAL_FRAME, state, targets);
    const blow = TEST_WEAPON.attack.damage * (crit ? TEST_WEAPON.critMul : 1);
    expect(Array.from(targets.health)).toEqual([0, 1000 - Math.round(blow * 0.5)]);
    const swung = world.events.find((e) => e.type === 'swung');
    expect(swung).toMatchObject({
      subject: 2,
      amount: blow,
      ref: 'test_weapon',
      shape: { kind: 'cone', angle: 120 },
    });
    expect(world.events.filter((e) => e.type === 'hit').map((e) => e.subject)).toEqual([0, 1]);
    // The fallen target is let go.
    expect(state.target).toBe(-1);
  });

  it('swings every `every` steps while a target stands in range, and not while none does', () => {
    const world = makeWorld();
    const state = createWeaponState(world);
    const targets = table(world, [at(1, 0, 0, 1e9)]);
    let swings = 0;
    for (let i = 0; i < 360; i++) swings += runWeapon(world, NEUTRAL_FRAME, state, targets).length;
    expect(swings).toBe(10);
    targets.z[0] = world.wayfarer.z + 10;
    for (let i = 0; i < 100; i++) runWeapon(world, NEUTRAL_FRAME, state, targets);
    expect(state.swings).toBe(10);
    expect(state.target).toBe(-1);
    expect(state.cooldown).toBe(0);
  });

  it('keeps its target until it leaves range or falls, then takes the nearest', () => {
    const world = makeWorld();
    const targets = table(world, [at(2, 0), at(2.5, 90)]);
    expect(chooseTarget(world, targets, -1, RANGE)).toBe(0);
    targets.x[1] = world.wayfarer.x + 1; // body 1 comes nearer: body 0 stays chosen
    expect(chooseTarget(world, targets, 0, RANGE)).toBe(0);
    targets.z[0] = world.wayfarer.z + 5; // body 0 leaves range
    expect(chooseTarget(world, targets, 0, RANGE)).toBe(1);
    targets.health[1] = 0;
    expect(chooseTarget(world, targets, 1, RANGE)).toBe(-1);
    // Ties go to the lower index.
    const tie = table(world, [at(1, 90), at(1, -90)]);
    expect(chooseTarget(world, tie, -1, RANGE)).toBe(0);
  });

  it('turns the Wayfarer to its target while the stick is idle, never while it moves or aims', () => {
    const world = makeWorld();
    const targets = table(world, [at(1.5, 90)]);
    world.wayfarer.facing = 0;
    swingOnce(world, targets, { ...NEUTRAL_FRAME, x: 0, y: 127 });
    expect(world.wayfarer.facing).toBe(0);
    swingOnce(world, targets, { ...NEUTRAL_FRAME, ax: -4, ay: 0 });
    expect(world.wayfarer.facing).toBe(0);
    swingOnce(world, targets);
    expect(world.wayfarer.facing).toBeCloseTo(datan2(1.5, 0), 9);
  });

  it('does nothing while the Wayfarer is down', () => {
    const world = makeWorld();
    world.wayfarer.health = 0;
    expect(swingOnce(world, table(world, [at(1, 0)]))).toEqual([]);
  });

  it('is critical at the data’s rate over 10,000 swings, within 1 %', () => {
    const world = makeWorld('crit-rate');
    const state = createWeaponState(world);
    const targets = table(world, [at(1, 0, 0, 1e12)]);
    let crits = 0;
    for (let i = 0; i < 10_000; i++) {
      state.cooldown = 0;
      runWeapon(world, NEUTRAL_FRAME, state, targets);
      const swung = world.events.find((e) => e.type === 'swung');
      if ((swung?.amount ?? 0) > TEST_WEAPON.attack.damage) crits++;
      world.events.length = 0;
    }
    expect(state.swings).toBe(10_000);
    expect(Math.abs(crits / 10_000 - TEST_WEAPON.critChance)).toBeLessThan(0.01);
  });
});

/** Steps a world with the weapon after each step against a ring of bodies circling the Wayfarer; the full hash. */
function blendRun(seed: string): string {
  const world = makeWorld(seed);
  const state: WeaponState = createWeaponState(world);
  const n = 8;
  const targets = table(
    world,
    Array.from({ length: n }, (_, i) => at(1 + (i % 4) * 0.6, i * 45, 0.3, 60)),
  );
  const input = new Rng(`${seed}/input`);
  for (let s = 0; s < 1200; s++) {
    const frame: InputFrame = { ...NEUTRAL_FRAME, x: input.int(-127, 127), y: input.int(-127, 127) };
    step(world, frame);
    // The bodies follow the Wayfarer round a slowly turning ring; the fallen rise again.
    for (let i = 0; i < n; i++) {
      const a = ((i * 45 + s) * Math.PI) / 180;
      const d = 1 + (i % 4) * 0.6;
      targets.x[i] = world.wayfarer.x + Math.sin(a) * d;
      targets.z[i] = world.wayfarer.z + Math.cos(a) * d;
      if ((targets.health[i] ?? 0) <= 0) targets.health[i] = 60;
    }
    runWeapon(world, frame, state, targets);
  }
  const h = new Hasher().str(hashWorld(world));
  hashWeapon(h, state);
  for (let i = 0; i < n; i++) h.f64(targets.health[i] ?? 0);
  expect(state.swings).toBeGreaterThan(20);
  return h.digest();
}

describe('the weapon in a run', () => {
  it('gives equal hashes for equal runs, another for another seed', () => {
    expect(blendRun('a')).toBe(blendRun('a'));
    expect(blendRun('a')).not.toBe(blendRun('b'));
  });
});
