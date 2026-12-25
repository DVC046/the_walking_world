// The derived stats (M4.A2, docs/systems/progression.md#the-effects): each effect primitive folded into the defs the
// systems read, a later rank replacing the earlier, the adds and multipliers in any order, and a boon taken mid-map
// raising the maxima at once. Test ids only (ADR 0013); the game's boons and upgrades: boons/effects.test.ts.
import type { Boon, Effect, Upgrade } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { hurtWayfarer } from './damage';
import { TEST_CONTENT, TEST_SLAM, TEST_SWEEP, testOptions } from './fixtures';
import { hashWorld } from './hash';
import { NEUTRAL_FRAME } from './input';
import { wayfarerBlowTaken } from './stats';
import { step } from './step';
import { markGroupRadius } from './wayfarer/skills/mark';
import { createWorld, type World } from './world';

function testBoon(id: string, ranks: Effect[][]): Boon {
  return {
    id,
    name: `boon.${id}.name`,
    hint: `boon.${id}.hint`,
    blurb: `boon.${id}.blurb`,
    target: 'wayfarer',
    rarity: 'common',
    ranks,
    tags: [id],
    icon: id,
  };
}

function testUpgrade(id: string, effects: Effect[]): Upgrade {
  return {
    id,
    name: `upgrade.${id}.name`,
    hint: `upgrade.${id}.hint`,
    zone: 'arms',
    rank: 1,
    cost: {},
    effects,
  };
}

const ws = (stat: string, add = 0, mul = 1) => ({ kind: 'wayfarer_stat', stat, add, mul }) as Effect;
const cs = (stat: string, add = 0, mul = 1) => ({ kind: 'colossus_stat', stat, add, mul }) as Effect;
const sk = (slot: string, field: string, add = 0, mul = 1) =>
  ({ kind: 'skill_mod', slot, field, add, mul }) as Effect;
const sp = (action: string, field: string, add = 0, mul = 1) =>
  ({ kind: 'support_mod', action, field, add, mul }) as Effect;

/** A test world holding these boons (each id once per rank) and upgrades from the start. */
function holding(boons: Boon[], held: string[], upgrades: Upgrade[] = []): World {
  const options = testOptions('stats');
  return createWorld({
    ...options,
    content: {
      ...TEST_CONTENT,
      boons: Object.fromEntries(boons.map((b) => [b.id, b])),
      upgrades: Object.fromEntries(upgrades.map((u) => [u.id, u])),
    },
    start: { ...options.start, boons: held, upgrades: upgrades.map((u) => u.id) },
  });
}

const one = (effects: Effect[]) => holding([testBoon('test_boon', [effects])], ['test_boon']);

describe('wayfarer_stat', () => {
  it('folds every stat into the Wayfarer and its weapon', () => {
    const world = one([
      ws('max_health', 20),
      ws('speed', 0, 1.2),
      ws('pickup_radius', 1),
      ws('attack_speed', 0, 1.5),
      ws('attack_damage', 3),
      ws('attack_range', 0.5),
      ws('crit_chance', 0.1),
    ]);
    expect(world.wayfarerDef.health).toBe(120);
    expect(world.wayfarer.maxHealth).toBe(120);
    expect(world.wayfarer.health).toBe(120);
    expect(world.wayfarerDef.speed).toBeCloseTo(6.6, 9);
    expect(world.wayfarerDef.pickupRadius).toBeCloseTo(3.5, 9);
    // Swings a second × 1.5: every 36 steps becomes every 24.
    expect(world.weapon.def.attack.every).toBe(24);
    expect(world.weapon.def.attack.damage).toBe(15);
    expect(world.weapon.def.attack.range).toBeCloseTo(2.7, 9);
    expect(world.weapon.def.critChance).toBeCloseTo(0.15, 9);
    // The content is untouched.
    expect(TEST_CONTENT.wayfarers.test_wayfarer?.health).toBe(100);
  });

  it('hits elites and bosses harder with elite_damage', () => {
    const world = one([ws('elite_damage', 0, 1.3)]);
    const targets = {
      count: 2,
      x: [0, 0],
      z: [0, 0],
      radius: [0, 0],
      health: [9, 9],
      priority: [0, 1],
      taken: [1, 2],
    };
    expect(wayfarerBlowTaken(world, targets, 0)).toBe(1);
    expect(wayfarerBlowTaken(world, targets, 1)).toBeCloseTo(2.6, 9);
  });

  it('changes the blows the Wayfarer takes with damage_taken', () => {
    const world = one([ws('damage_taken', 0, 0.5)]);
    const dealt = hurtWayfarer(world, {
      amount: 20,
      x: world.wayfarer.x,
      z: world.wayfarer.z,
      knockback: 0,
      source: 0,
    });
    expect(dealt).toBe(10);
  });
});

describe('colossus_stat', () => {
  it('folds every stat into the colossus, its maxima full at the start', () => {
    const world = one([
      cs('max_vitality', 500),
      cs('armour', 0.1),
      cs('stability', 0, 2),
      cs('recovery', 0, 1.5),
      cs('core_energy', 20),
      cs('energy_regen', 0.5),
      cs('walk_speed', 0, 1.25),
      cs('wake_radius', 100),
      cs('zone_integrity', 0, 1.5),
    ]);
    const def = world.colossusDef;
    const c = world.colossus;
    expect([def.vitality, c.vitality, c.maxVitality]).toEqual([3500, 3500, 3500]);
    expect(def.armour).toBeCloseTo(0.3, 9);
    expect([def.stability, c.stability, c.maxStability]).toEqual([600, 600, 600]);
    expect(def.recovery).toBe(6);
    expect([def.coreEnergy.max, c.energy, c.maxEnergy]).toEqual([120, 120, 120]);
    expect(def.coreEnergy.regen).toBe(2);
    expect(def.walkSpeed).toBeCloseTo(1.5, 9);
    // The Wake never reaches past `far`.
    expect(def.wake.radius).toBe(def.wake.far);
    expect(c.zones.map((z) => [z.integrity, z.maxIntegrity])).toEqual([
      [750, 750],
      [525, 525],
      [600, 600],
    ]);
  });

  it('caps armour at 0.8', () => {
    expect(one([cs('armour', 2)]).colossusDef.armour).toBe(0.8);
  });
});

describe('skill_mod', () => {
  it('changes the field of its slot only', () => {
    const world = one([
      sk('dash', 'distance', 0, 1.3),
      sk('dash', 'cooldown', 0, 0.85),
      sk('burst', 'radius', 0, 1.25),
      sk('burst', 'damage', 10),
      sk('burst', 'windup', 2),
      sk('mark', 'response', 0, 0.5),
      // A field the action lacks changes nothing.
      sk('dash', 'heal', 50),
    ]);
    const s = world.skills;
    expect(s.dash.action.distance).toBeCloseTo(6.5, 9);
    expect(s.dash.cooldown).toBe(255);
    expect(s.burst.action.radius).toBeCloseTo(4.375, 9);
    expect(s.burst.action.damage).toBe(40);
    expect(s.burst.action.windup).toBe(8);
    expect(s.burst.cooldown).toBe(600);
    expect(s.mark.action.response).toEqual({ inWake: 23, outside: 45 });
  });
});

describe('support_mod', () => {
  it('changes the supports of its action kind, the wind-up never below the warning floor', () => {
    const world = one([
      sp('slam', 'radius', 1),
      sp('slam', 'damage', 0, 1.25),
      sp('slam', 'windup', 0, 0.5),
      sp('sweep', 'cooldown', 0, 0.5),
    ]);
    const [slam, sweep] = world.supports.map((s) => s.def);
    expect(slam?.action).toMatchObject({ kind: 'slam', radius: 5, damage: 150 });
    expect(slam?.windup).toBe(30);
    expect(slam?.cooldown).toBe(TEST_SLAM.cooldown);
    expect(sweep?.cooldown).toBe(TEST_SWEEP.cooldown / 2);
    expect(sweep?.action).toEqual(TEST_SWEEP.action);
    // The mark gathers its group by the folded slam.
    expect(markGroupRadius(world)).toBe(5);
  });

  it('comes from an upgrade as from a boon', () => {
    const world = holding(
      [],
      [],
      [testUpgrade('test_upgrade', [sp('slam', 'radius', 1), sp('slam', 'windup', 0, 0.8)])],
    );
    expect(world.supports[0]?.def.action).toMatchObject({ radius: 5 });
    expect(world.supports[0]?.def.windup).toBe(36);
  });
});

describe('folding', () => {
  const ranked = testBoon('test_ranked', [[ws('max_health', 20)], [ws('max_health', 40)]]);

  it('replaces a rank with the next, the last rank standing beyond it', () => {
    expect(holding([ranked], ['test_ranked']).wayfarerDef.health).toBe(120);
    expect(holding([ranked], ['test_ranked', 'test_ranked']).wayfarerDef.health).toBe(140);
    expect(holding([ranked], ['test_ranked', 'test_ranked', 'test_ranked']).wayfarerDef.health).toBe(140);
  });

  it('adds then multiplies, in any order', () => {
    const add = testBoon('test_add', [[ws('speed', 1)]]);
    const mul = testBoon('test_mul', [[ws('speed', 0, 2)]]);
    const a = holding([add, mul], ['test_add', 'test_mul']);
    const b = holding([add, mul], ['test_mul', 'test_add']);
    expect(a.wayfarerDef.speed).toBe(13);
    expect(b.wayfarerDef.speed).toBe(13);
  });

  it('raises the maxima at once when a boon is taken mid-map, a fallen Wayfarer staying down', () => {
    const big = testBoon('test_big', [[ws('max_health', 20), cs('max_vitality', 500)]]);
    const world = holding([big, ranked], []);
    world.wayfarer.health = 50;
    world.colossus.vitality = 1000;
    world.resonator.offer = [{ boon: 'test_big', rank: 1 }];
    step(world, { ...NEUTRAL_FRAME, choose: 0 });
    expect([world.wayfarer.health, world.wayfarer.maxHealth]).toEqual([70, 120]);
    expect([world.colossus.vitality, world.colossus.maxVitality]).toEqual([1500, 3500]);

    world.wayfarer.health = 0;
    world.resonator.offer = [{ boon: 'test_ranked', rank: 1 }];
    step(world, { ...NEUTRAL_FRAME, choose: 0 });
    expect([world.wayfarer.health, world.wayfarer.maxHealth]).toEqual([0, 140]);
  });

  it('takes a boon mid-map to the same state as holding it from the start, but for what the map did', () => {
    const boon = testBoon('test_swift', [[ws('attack_speed', 0, 1.5), sk('dash', 'distance', 2)]]);
    const taken = holding([boon], []);
    taken.resonator.offer = [{ boon: 'test_swift', rank: 1 }];
    step(taken, { ...NEUTRAL_FRAME, choose: 0 });
    const held = holding([boon], ['test_swift']);
    expect(taken.weapon.def).toEqual(held.weapon.def);
    expect(taken.skills.dash).toEqual(held.skills.dash);
    // Equal boons, equal worlds: the same hash.
    expect(hashWorld(holding([boon], ['test_swift']))).toBe(hashWorld(held));
  });
});
