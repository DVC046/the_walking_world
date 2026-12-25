// The Screamer's rules (card M3.A2, docs/game/08-enemies.md): it keeps 10–14 m from its target; its spit warns the
// landing circle at once and a projectile carries it there, landing on the strike step; its scream warns its ring and
// hastens the Hollow in it; every landing is shown ≥ 30 steps before, none passes a wall; equal runs hash alike. The
// design's numbers (docs/game/08-enemies.md#the-mvps-hollow) under test ids.
import type { Encounter, Enemy } from '@ww/shared/schemas';
import { MIN_WARNING_STEPS } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { cellBlocks } from '../move/collide';
import { PROJECTILE_END } from '../projectiles/system';
import { runSteps, step } from '../step';
import { type Content, createWorld, type World } from '../world';
import { HOLLOW_CONTENT, place, TEST_CHASER, TEST_HOLLOWLING, TEST_QUIET } from './fixtures';
import { hasteOf } from './ranged';
import { MOTION } from './table';

const SCREAMER: Enemy = {
  ...TEST_HOLLOWLING,
  id: 'test_screamer',
  role: 'ranged',
  health: 40,
  speed: 2.5,
  radius: 0.5,
  mass: 0.3,
  targets: { prefer: 'wayfarer', aggro: 16, zone: 'back', outsideWakeOnly: false },
  behaviours: [{ kind: 'keep_distance', min: 10, max: 14 }],
  attacks: [
    {
      kind: 'spit',
      damage: 8,
      colossusDamage: 10,
      warn: 40,
      range: 14,
      speed: 9,
      radius: 0.8,
      projectile: 0.25,
      knockback: 0.8,
      cooldown: 120,
    },
    { kind: 'scream', radius: 7, speed: 1.2, lasts: 240, warn: 60, cooldown: 720 },
  ],
};
const SPIT = SCREAMER.attacks[0] as Extract<Enemy['attacks'][number], { kind: 'spit' }>;
const SCREAM = SCREAMER.attacks[1] as Extract<Enemy['attacks'][number], { kind: 'scream' }>;
/** One that only keeps its distance: a body to watch move. */
const KEEPER: Enemy = { ...SCREAMER, id: 'test_keeper', health: 50_000, attacks: [] };
/** One that only spits, and one that only screams. */
const SPITTER: Enemy = { ...SCREAMER, id: 'test_spitter', attacks: [SPIT] };
const HOWLER: Enemy = { ...SCREAMER, id: 'test_howler', attacks: [SCREAM] };

const SCREAMERS: Encounter = {
  ...TEST_QUIET,
  id: 'test_screamers',
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    {
      at: 1,
      kind: 'wave',
      groups: [SCREAMER, KEEPER, SPITTER, HOWLER, TEST_HOLLOWLING, TEST_CHASER].map((e) => ({
        enemy: e.id,
        count: 1,
        edge: 'any' as const,
      })),
    },
  ],
};

const CONTENT: Content = {
  ...HOLLOW_CONTENT,
  enemies: {
    ...HOLLOW_CONTENT.enemies,
    [SCREAMER.id]: SCREAMER,
    [KEEPER.id]: KEEPER,
    [SPITTER.id]: SPITTER,
    [HOWLER.id]: HOWLER,
  },
  encounters: { ...HOLLOW_CONTENT.encounters, [SCREAMERS.id]: SCREAMERS },
};

const still = () => NEUTRAL_FRAME;

/** A world whose colossus stands at the start of the strip (a stagger without end), the Wayfarer at (12, 26). */
function screamerWorld(seed: string): World {
  const options = testOptions(seed);
  const world = createWorld({
    ...options,
    map: { ...options.map, encounter: SCREAMERS.id },
    content: CONTENT,
  });
  world.colossus.staggerUntil = 1e9;
  world.wayfarer.x = 12;
  world.wayfarer.z = 26;
  return world;
}

function distance(world: World, i: number): number {
  const t = world.hollow.table;
  return Math.hypot((t.x[i] ?? 0) - world.wayfarer.x, (t.z[i] ?? 0) - world.wayfarer.z);
}

describe('keep_distance', () => {
  it('backs off when too near and closes in when too far, then holds between min and max facing its target', () => {
    for (const z of [30, 46]) {
      const world = screamerWorld(`keep-${z}`);
      const i = place(world, KEEPER.id, 12, z);
      runSteps(world, 300, still);
      const d = distance(world, i);
      expect(d, `from ${z - 26} m`).toBeGreaterThanOrEqual(10 - 0.05);
      expect(d, `from ${z - 26} m`).toBeLessThanOrEqual(14 + 0.05);
      const t = world.hollow.table;
      expect(Math.hypot(t.vx[i] ?? 0, t.vz[i] ?? 0)).toBeLessThan(0.01);
      // Facing south, toward the Wayfarer.
      expect(Math.abs(Math.abs(t.facing[i] ?? 0) - Math.PI)).toBeLessThan(0.05);
    }
  });

  it('backs off along a wall behind it, up the flow field, instead of standing against it', () => {
    // The cliff starts at x 4: straight away from a Wayfarer at (12, 26) is into it, 7 m off.
    const world = screamerWorld('keep-wall');
    const i = place(world, KEEPER.id, 5, 26);
    runSteps(world, 300, still);
    const t = world.hollow.table;
    expect(cellBlocks(world.map, Math.floor(t.x[i] ?? 0), Math.floor(t.z[i] ?? 0))).toBe(false);
    expect(distance(world, i)).toBeGreaterThanOrEqual(10 - 0.05);
    expect(distance(world, i)).toBeLessThanOrEqual(14 + 0.05);
  });
});

describe('the spit', () => {
  it('warns its landing circle at once, holds the projectile through the wind-up, flies it there and strikes', () => {
    const world = screamerWorld('spit');
    const i = place(world, SPITTER.id, 12, 38);
    step(world, still());
    const warned = world.events.find((e) => e.type === 'warned' && e.ref === SPITTER.id);
    expect(warned?.shape).toMatchObject({ kind: 'circle', x: 12, z: 26, radius: SPIT.radius });
    const flight = Math.ceil((12 / SPIT.speed) * 60);
    expect(warned?.amount).toBe(SPIT.warn + flight);
    expect(world.hollow.table.motion[i]).toBe(MOTION.spit);
    const p = world.projectiles;
    expect(p.live).toBe(1);
    const warnedAt = world.step - 1;

    let launched = -1;
    let landed = -1;
    let hurt = -1;
    let last = p.z[0] ?? 0;
    for (let s = 0; s < SPIT.warn + flight + 2; s++) {
      step(world, still());
      for (const e of world.events) {
        if (e.type === 'projectile_launched') launched = e.step;
        if (e.type === 'projectile_ended' && e.amount === PROJECTILE_END.landed) landed = e.step;
        if (e.type === 'wayfarer_hurt' && e.ref === SPITTER.id) hurt = e.step;
      }
      if (p.live > 0 && launched >= 0) {
        // It only comes nearer, on its line.
        expect(p.z[0] ?? 0).toBeLessThanOrEqual(last + 1e-9);
        expect(p.x[0] ?? 0).toBeCloseTo(12, 6);
        last = p.z[0] ?? 0;
      }
    }
    expect(launched).toBe(warnedAt + SPIT.warn);
    expect(landed).toBe(warnedAt + SPIT.warn + flight);
    expect(hurt).toBe(landed);
    expect(world.wayfarer.health).toBe(world.wayfarer.maxHealth - SPIT.damage);
    expect(p.live).toBe(0);
  });

  it('misses a Wayfarer who steps out of the circle', () => {
    const world = screamerWorld('dodge');
    place(world, SPITTER.id, 12, 38);
    step(world, still());
    // East, out of the 0.8 m circle well before it lands.
    runSteps(world, 60, () => ({ ...NEUTRAL_FRAME, x: 127 }));
    runSteps(world, 120, still);
    expect(world.wayfarer.health).toBe(world.wayfarer.maxHealth);
  });
});

describe('the scream', () => {
  it('warns its ring and hastens the Hollow in it by its speed for its time, hurting nobody', () => {
    const world = screamerWorld('scream');
    const i = place(world, HOWLER.id, 12, 38);
    const k = place(world, TEST_CHASER.id, 14, 40);
    step(world, still());
    const warned = world.events.find((e) => e.type === 'warned' && e.ref === HOWLER.id);
    expect(warned?.shape).toMatchObject({ kind: 'circle', radius: SCREAM.radius });
    expect(warned?.amount).toBeGreaterThanOrEqual(Math.max(SCREAM.warn, MIN_WARNING_STEPS));
    const strikeAt = (warned?.step ?? 0) + (warned?.amount ?? 0);
    const t = world.hollow.table;
    runSteps(world, strikeAt - world.step, still);
    expect(hasteOf(t, k, world.step)).toBe(1);
    step(world, still());
    expect(hasteOf(t, k, world.step)).toBe(SCREAM.speed);
    expect(hasteOf(t, i, world.step)).toBe(SCREAM.speed);
    expect(Math.hypot(t.vx[k] ?? 0, t.vz[k] ?? 0)).toBeCloseTo(TEST_CHASER.speed * SCREAM.speed, 6);
    expect(t.hasteUntil[k]).toBe(strikeAt + SCREAM.lasts);
    expect(hasteOf(t, k, strikeAt + SCREAM.lasts + 1)).toBe(1);
    expect(world.wayfarer.health).toBe(world.wayfarer.maxHealth);
    // It screams again only after its cooldown.
    expect(t.nextSpecial[i]).toBe(strikeAt + SCREAM.cooldown);
  });

  it('does not scream with nobody to hasten', () => {
    const world = screamerWorld('alone');
    place(world, HOWLER.id, 12, 38);
    runSteps(world, 120, still);
    expect(world.attacks).toHaveLength(0);
  });
});

/** A restless player: the stick turns slowly, two seconds of standing in every five, Arc Burst now and then. */
function restless(s: number): InputFrame {
  const a = s / 90;
  if (s % 300 < 120) return NEUTRAL_FRAME;
  return {
    ...NEUTRAL_FRAME,
    x: Math.round(Math.cos(a) * 127),
    y: Math.round(Math.sin(a * 1.3) * 127),
    buttons: s % 400 === 130 ? 2 : 0,
  };
}

/** Plays screamers and kin against a restless Wayfarer; checks every step's projectiles and returns the world. */
function fight(seed: string, steps: number, check?: (world: World) => void): World {
  const world = screamerWorld(seed);
  for (const [x, z] of [
    [8, 40],
    [16, 44],
    [12, 34],
  ] as const)
    place(world, SCREAMER.id, x, z);
  place(world, TEST_HOLLOWLING.id, 10, 38);
  place(world, TEST_HOLLOWLING.id, 14, 39);
  for (let s = 0; s < steps; s++) {
    step(world, restless(s));
    check?.(world);
  }
  return world;
}

describe('fairness and determinism', () => {
  it('shows every landing ≥ 30 steps before it, hurts only inside it, and never flies through a wall', () => {
    const warned = new Map<number, { step: number; x: number; z: number }>();
    const counts = { landed: 0, stopped: 0, hurt: 0 };
    fight('fair', 4000, (world) => {
      for (const e of world.events) {
        if (
          e.type === 'warned' &&
          e.ref === SCREAMER.id &&
          e.shape?.kind === 'circle' &&
          e.shape.radius === SPIT.radius
        )
          warned.set(e.subject ?? -1, { step: e.step, x: e.x, z: e.z });
        if (e.type === 'projectile_ended') {
          if (e.amount === PROJECTILE_END.landed) counts.landed++;
          else counts.stopped++;
        }
        if (e.type === 'wayfarer_hurt' && e.ref === SCREAMER.id) {
          const w = warned.get(e.subject ?? -1);
          expect(w, 'a spit hurt without its warning').toBeDefined();
          if (!w) continue;
          expect(e.step - w.step).toBeGreaterThanOrEqual(MIN_WARNING_STEPS);
          // Where the circle was shown (the hurt is reported where the Wayfarer stood).
          expect(Math.hypot(e.x - w.x, e.z - w.z)).toBeLessThanOrEqual(SPIT.radius + 1e-9);
          counts.hurt++;
        }
      }
      const p = world.projectiles;
      for (let i = 0; i < p.count; i++) {
        if (p.used[i] !== 1) continue;
        expect(cellBlocks(world.map, Math.floor(p.x[i] ?? 0), Math.floor(p.z[i] ?? 0))).toBe(false);
        const a = world.attacks.find((x) => x.id === p.attack[i]);
        if (a) expect(a.strikeAt - a.warned).toBeGreaterThanOrEqual(MIN_WARNING_STEPS);
      }
    });
    expect(counts.landed).toBeGreaterThan(5);
    expect(counts.hurt).toBeGreaterThan(0);
  });

  it('hashes equal runs alike and different ones apart', () => {
    const a = fight('hash', 1500);
    const b = fight('hash', 1500);
    expect(hashWorld(a)).toBe(hashWorld(b));
    expect(hashWorld(fight('hash', 1499))).not.toBe(hashWorld(a));
  });
});
