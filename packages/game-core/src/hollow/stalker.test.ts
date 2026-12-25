// The Hollow Stalker's rules (card M2.A5, docs/systems/hollow.md#guards): a guard keeps its post until the Wayfarer
// comes within its radius or hurts it, growls (`hollow_roused`) and hunts; it never enters the Wake, withdraws to its
// post within 3 s of the Wayfarer's return, warns every leap, drops its reward; equal runs hash alike. The design's
// numbers (docs/game/08-enemies.md#the-mvps-hollow) under test ids.
import type { Encounter, Enemy, Resource } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { findAttack } from '../attack/system';
import { testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { NEUTRAL_FRAME } from '../input';
import { runSteps, step } from '../step';
import { type Content, createWorld, type World } from '../world';
import { LEAP_STEPS } from './behave';
import { HOLLOW_CONTENT, place, TEST_HOLLOWLING, TEST_QUIET } from './fixtures';
import { ROUSE_STEPS } from './guard';
import { AIM, MOTION } from './table';

const FRAGMENT: Resource = {
  id: 'test_fragment',
  name: 'resource.test_fragment.name',
  hint: 'resource.test_fragment.hint',
  kind: 'fragment',
  radius: 0.2,
  magnet: true,
  carried: false,
  asset: 'test_fragment',
};
const STONE: Resource = { ...FRAGMENT, id: 'test_stone', kind: 'material', radius: 0.25 };

const STALKER: Enemy = {
  ...TEST_HOLLOWLING,
  id: 'test_stalker',
  role: 'elite',
  rank: 'elite',
  health: 420,
  speed: 5,
  radius: 0.6,
  mass: 0.7,
  targets: { prefer: 'wayfarer', aggro: 18, outsideWakeOnly: true },
  behaviours: [{ kind: 'guard', radius: 10 }, { kind: 'chase' }],
  attacks: [
    {
      kind: 'bite',
      damage: 16,
      colossusDamage: 0,
      warn: 30,
      reach: 1.3,
      lunge: 1.2,
      knockback: 0.8,
      cooldown: 75,
    },
    { kind: 'leap', damage: 24, warn: 50, range: 9, radius: 2, knockback: 0.8, cooldown: 360 },
  ],
  drops: { fragments: 15, table: [{ resource: STONE.id, chance: 1, count: 5 }] },
};
const LEAP = STALKER.attacks[1] as Extract<Enemy['attacks'][number], { kind: 'leap' }>;

const STALKERS: Encounter = {
  ...TEST_QUIET,
  id: 'test_stalkers',
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    { at: 1, kind: 'wave', groups: [{ enemy: STALKER.id, count: 1, edge: 'any' }] },
  ],
};

const CONTENT: Content = {
  ...HOLLOW_CONTENT,
  enemies: { ...HOLLOW_CONTENT.enemies, [STALKER.id]: STALKER },
  encounters: { ...HOLLOW_CONTENT.encounters, [STALKERS.id]: STALKERS },
  resources: { [FRAGMENT.id]: FRAGMENT, [STONE.id]: STONE },
};

const SIZE = 100;
const WAKE = 14;
const still = () => NEUTRAL_FRAME;

/** An open field with a straight road up its middle; the colossus stands (a stagger without end) unless `walking`. */
function fieldWorld(seed: string, walking = false): World {
  const options = testOptions(seed);
  const world = createWorld({
    ...options,
    map: {
      ...options.map,
      width: SIZE,
      height: SIZE,
      cells: new Uint8Array(SIZE * SIZE),
      start: { x: 50, z: 12 },
      route: [
        { x: 50, z: 5 },
        { x: 50, z: 95 },
      ],
      encounter: STALKERS.id,
    },
    content: CONTENT,
  });
  if (!walking) world.colossus.staggerUntil = 1e9;
  return world;
}

function standAt(world: World, x: number, z: number): void {
  world.wayfarer.x = x;
  world.wayfarer.z = z;
  world.wayfarer.vx = 0;
  world.wayfarer.vz = 0;
}

function fromColossus(world: World, i: number): number {
  const t = world.hollow.table;
  return Math.hypot((t.x[i] ?? 0) - world.colossus.x, (t.z[i] ?? 0) - world.colossus.z);
}

function fromPost(world: World, i: number): number {
  const t = world.hollow.table;
  return Math.hypot((t.x[i] ?? 0) - (t.postX[i] ?? 0), (t.z[i] ?? 0) - (t.postZ[i] ?? 0));
}

const roused = (world: World) => world.events.filter((e) => e.type === 'hollow_roused');

describe('the Hollow Stalker', () => {
  it('keeps its post until the Wayfarer comes within its radius, growls once, then hunts', () => {
    const world = fieldWorld('post');
    const i = place(world, STALKER.id, 80, 50);
    standAt(world, 80, 30);
    let growls = 0;
    for (let s = 0; s < 240; s++) {
      step(world, NEUTRAL_FRAME);
      growls += roused(world).length;
    }
    expect(growls).toBe(0);
    expect(fromPost(world, i)).toBeLessThan(0.01);
    expect(world.hollow.table.aim[i]).toBe(AIM.post);

    standAt(world, 80, 41);
    step(world, NEUTRAL_FRAME);
    expect(roused(world)).toEqual([expect.objectContaining({ subject: i, ref: STALKER.id, x: 80, z: 50 })]);
    // It growls where it stands, facing the Wayfarer, and starts nothing.
    for (let s = 1; s < ROUSE_STEPS; s++) {
      step(world, NEUTRAL_FRAME);
      expect(world.events.some((e) => e.type === 'warned' || e.type === 'hollow_roused')).toBe(false);
      expect(fromPost(world, i)).toBeLessThan(0.01);
    }
    // Then it comes for the Wayfarer (until its leap reaches them).
    runSteps(world, 10, still);
    expect(fromPost(world, i)).toBeGreaterThan(0.5);
    expect(world.hollow.table.aim[i]).toBe(AIM.wayfarer);
  });

  it('is roused when hurt at its post, the Wayfarer far', () => {
    const world = fieldWorld('hurt');
    const i = place(world, STALKER.id, 80, 50);
    standAt(world, 80, 25);
    runSteps(world, 10, still);
    const t = world.hollow.table;
    t.health[i] = STALKER.health - 1;
    step(world, NEUTRAL_FRAME);
    expect(roused(world)).toHaveLength(1);
    runSteps(world, ROUSE_STEPS + 30, still);
    expect(t.aim[i]).toBe(AIM.wayfarer);
  });

  it('never enters the Wake, hunting round its edge while the colossus walks', () => {
    const world = fieldWorld('edge', true);
    const t = world.hollow.table;
    const i = place(world, STALKER.id, 75, 30);
    t.health[i] = STALKER.health - 1;
    let least = Number.POSITIVE_INFINITY;
    let inside = 0;
    for (let s = 0; s < 2400; s++) {
      // The Wayfarer circles the colossus, in and out of the Wake, and never falls.
      const c = world.colossus;
      const a = s * 0.004;
      const d = s % 600 < 420 ? WAKE + 1.5 : WAKE - 5;
      standAt(world, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d);
      world.wayfarer.health = world.wayfarerDef.health;
      step(world, NEUTRAL_FRAME);
      if (d < WAKE) inside++;
      least = Math.min(least, fromColossus(world, i));
    }
    expect(inside).toBeGreaterThan(0);
    expect(least).toBeGreaterThanOrEqual(WAKE - 1e-6);
    // It came to the edge: the hunt was close.
    expect(least).toBeLessThan(WAKE + 1);
  });

  it('gives up and withdraws to its post within 3 s of the Wayfarer returning to the Wake', () => {
    const world = fieldWorld('withdraw');
    const t = world.hollow.table;
    const c = world.colossus;
    const i = place(world, STALKER.id, c.x + 30, c.z + 20);
    t.health[i] = STALKER.health - 1;
    // Out in the field, 20 m off the colossus's side: the stalker comes.
    const out = { x: c.x + 20, z: c.z };
    let near = false;
    for (let s = 0; s < 900 && !near; s++) {
      standAt(world, out.x, out.z);
      world.wayfarer.health = world.wayfarerDef.health;
      step(world, NEUTRAL_FRAME);
      near = Math.hypot((t.x[i] ?? 0) - out.x, (t.z[i] ?? 0) - out.z) < 4;
    }
    expect(near).toBe(true);

    // Back into the Wake.
    standAt(world, c.x + 6, c.z);
    const back = world.step;
    const under = t.attack[i] ?? -1;
    let warnedAfter = 0;
    let withdrawing = -1;
    for (let s = 0; s < 900; s++) {
      world.wayfarer.health = world.wayfarerDef.health;
      const before = fromPost(world, i);
      step(world, NEUTRAL_FRAME);
      const id = t.attack[i] ?? -1;
      if (id >= 0 && id !== under) warnedAfter++;
      if (withdrawing < 0 && t.aim[i] === AIM.post && fromPost(world, i) < before)
        withdrawing = world.step - back;
    }
    expect(warnedAfter).toBe(0);
    expect(withdrawing).toBeGreaterThanOrEqual(0);
    expect(withdrawing).toBeLessThanOrEqual(180);
    expect(fromPost(world, i)).toBeLessThan(0.1);
    expect(t.rousedAt[i]).toBe(-1);
    expect(fromColossus(world, i)).toBeGreaterThanOrEqual(WAKE);
  });

  it('warns every leap for its whole warning, and lands where the Wayfarer stood', () => {
    const world = fieldWorld('leap');
    const t = world.hollow.table;
    const c = world.colossus;
    const at = { x: c.x + 25, z: c.z + 20 };
    const i = place(world, STALKER.id, at.x + 7, at.z);
    t.health[i] = STALKER.health - 1;
    let leaps = 0;
    let last = -1;
    for (let s = 0; s < 1800; s++) {
      // The Wayfarer steps between two spots 7 m apart now and then, so the stalker leaps again.
      const spot = Math.floor(s / 400) % 2 === 0 ? at : { x: at.x, z: at.z + 7 };
      standAt(world, spot.x, spot.z);
      world.wayfarer.health = world.wayfarerDef.health;
      step(world, NEUTRAL_FRAME);
      const id = t.attack[i] ?? -1;
      if (id < 0 || id === last) continue;
      last = id;
      const attack = findAttack(world, id);
      expect(attack).toBeDefined();
      if (t.motion[i] !== MOTION.leap || !attack) continue;
      leaps++;
      // Published the step it starts, its whole warning ahead, the circle where the Wayfarer stood.
      expect(world.events.some((e) => e.type === 'warned' && e.subject === id)).toBe(true);
      expect(attack.strikeAt - attack.warned).toBeGreaterThanOrEqual(LEAP.warn);
      expect(attack.shape).toMatchObject({ kind: 'circle', x: spot.x, z: spot.z, radius: LEAP.radius });
      // It stands through the warning, flies the last steps and lands against the Wayfarer.
      const from = { x: t.x[i] ?? 0, z: t.z[i] ?? 0 };
      runSteps(world, attack.strikeAt - world.step - LEAP_STEPS, () => {
        world.wayfarer.health = world.wayfarerDef.health;
        return NEUTRAL_FRAME;
      });
      expect(Math.hypot((t.x[i] ?? 0) - from.x, (t.z[i] ?? 0) - from.z)).toBeLessThan(1e-9);
      runSteps(world, LEAP_STEPS, () => NEUTRAL_FRAME);
      const landed = Math.hypot((t.x[i] ?? 0) - spot.x, (t.z[i] ?? 0) - spot.z);
      expect(landed).toBeLessThanOrEqual(world.wayfarerDef.radius + STALKER.radius + 0.01);
      // It strikes on the next step, where it landed.
      step(world, NEUTRAL_FRAME);
      expect(world.events.some((e) => e.type === 'wayfarer_hurt' && e.subject === id)).toBe(true);
    }
    expect(leaps).toBeGreaterThanOrEqual(2);
  });

  it('drops its reward where it falls', () => {
    const world = fieldWorld('reward');
    const i = place(world, STALKER.id, 80, 50);
    standAt(world, 80, 25);
    world.hollow.table.health[i] = 0;
    step(world, NEUTRAL_FRAME);
    expect(world.events.filter((e) => e.type === 'hollow_died')).toHaveLength(1);
    const res = world.pickups.resources;
    const lying = (id: string) =>
      world.pickups.lying.filter((p) => res[p.res]?.id === id).reduce((n, p) => n + p.amount, 0);
    expect(lying(FRAGMENT.id)).toBe(15);
    expect(lying(STONE.id)).toBe(5);
  });

  it('hashes alike over equal runs, and its post and rousing count', () => {
    const play = (wayfarerZ: number) => {
      const world = fieldWorld('hash');
      place(world, STALKER.id, 80, 50);
      standAt(world, 80, wayfarerZ);
      runSteps(world, 600, still);
      return hashWorld(world);
    };
    expect(play(42)).toBe(play(42));
    expect(play(42)).not.toBe(play(30));
  });
});
