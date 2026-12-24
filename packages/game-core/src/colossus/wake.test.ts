// The Wake and the distance bands (card M2.A1): each band's edge belongs to the nearer band; the damage taken inside the
// Wake; health back after 3 s unhit, inside it only; `wake_left` and `wake_entered` once per crossing; the colossus
// never slows while the Wayfarer is inside, and waits while it is far or lost.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { type Blow, hitColossus, hurtWayfarer } from '../damage';
import { TEST_COLOSSUS, TEST_CONTENT, testOptions } from '../fixtures';
import { hollowWorld } from '../hollow/fixtures';
import { NEUTRAL_FRAME } from '../input';
import { step } from '../step';
import { createWorld, type World, type WorldOptions } from '../world';
import { bandAt, isFar, REGEN_QUIET, runWake, vitalityFloor, wakeBand, wakeDamageTaken } from './wake';

const WAKE = {
  radius: 14,
  damageTaken: 0.8,
  pickup: 1.5,
  regen: 1,
  far: 45,
  waitSpeed: 0.5,
  lost: 70,
  holds: 0.25,
};
const colossus = { ...TEST_COLOSSUS, wake: WAKE };
const options = (wake = WAKE): WorldOptions => ({
  ...testOptions(),
  content: { ...TEST_CONTENT, colossi: { [colossus.id]: { ...colossus, wake } } },
});
const blow = (amount: number): Blow => ({ amount, x: 0, z: 0, knockback: 0, source: 1 });

/** Puts the Wayfarer `d` m east of the colossus's centre. */
function standAt(world: World, d: number): void {
  world.wayfarer.x = world.colossus.x + d;
  world.wayfarer.z = world.colossus.z;
}

describe('the distance bands', () => {
  it('give each edge to the nearer band', () => {
    const at = (d: number) => bandAt(WAKE, d * d);
    expect([0, 14, 14.001, 45, 45.001, 70, 70.001, 500].map(at)).toEqual([
      'wake',
      'wake',
      'exploring',
      'exploring',
      'far',
      'far',
      'lost',
      'lost',
    ]);
    expect(['wake', 'exploring', 'far', 'lost'].map((b) => isFar(b as never))).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  it('read where the Wayfarer and the colossus stand now', () => {
    const world = createWorld(options());
    for (const [d, band] of [
      [WAKE.radius, 'wake'],
      [WAKE.radius + 0.01, 'exploring'],
      [WAKE.far + 0.01, 'far'],
      [WAKE.lost + 0.01, 'lost'],
    ] as const) {
      standAt(world, d);
      expect(wakeBand(world)).toBe(band);
    }
  });
});

describe('inside the Wake', () => {
  it('the Wayfarer takes the Wake’s share of a blow; outside, the whole', () => {
    const world = createWorld(options());
    standAt(world, WAKE.radius);
    expect(wakeDamageTaken(world)).toBe(0.8);
    expect(hurtWayfarer(world, blow(20))).toBe(16);
    world.wayfarer.mercyUntil = -1;
    standAt(world, WAKE.radius + 0.01);
    expect(wakeDamageTaken(world)).toBe(1);
    expect(hurtWayfarer(world, blow(20))).toBe(20);
  });

  it('gives health back `regen` a second once unhit for 3 s, and only inside', () => {
    const world = createWorld(options());
    const w = world.wayfarer;
    const keep = (d: number) => {
      standAt(world, d);
      step(world, NEUTRAL_FRAME);
    };
    keep(1);
    hurtWayfarer(world, blow(20));
    const hurt = w.health;
    const hitAt = w.hurtAt;
    expect(hitAt).toBe(world.step);
    while (world.step - hitAt < REGEN_QUIET) keep(1);
    expect(w.health).toBe(hurt);
    for (let i = 0; i < 3 * STEPS_PER_SECOND; i++) keep(1);
    expect(w.health).toBe(hurt + 3);
    // Outside the Wake nothing comes back.
    for (let i = 0; i < 3 * STEPS_PER_SECOND; i++) keep(WAKE.radius + 1);
    expect(w.health).toBe(hurt + 3);
    // Never above the most, never for the fallen.
    w.health = w.maxHealth - 1;
    for (let i = 0; i < 3 * STEPS_PER_SECOND; i++) keep(1);
    expect(w.health).toBe(w.maxHealth);
    // The wake system alone: a fallen Wayfarer is the objective's (its lift).
    w.health = 0;
    standAt(world, 1);
    for (let i = 0; i < 3 * STEPS_PER_SECOND; i++, world.step++) runWake(world);
    expect(w.health).toBe(0);
  });

  it('a hit starts the wait again', () => {
    const world = createWorld(options());
    const w = world.wayfarer;
    standAt(world, 1);
    hurtWayfarer(world, blow(20));
    for (let i = 0; i < REGEN_QUIET - 1; i++) {
      standAt(world, 1);
      step(world, NEUTRAL_FRAME);
    }
    w.mercyUntil = -1;
    hurtWayfarer(world, blow(10));
    const left = w.health;
    for (let i = 0; i < REGEN_QUIET; i++) {
      standAt(world, 1);
      step(world, NEUTRAL_FRAME);
    }
    expect(w.health).toBe(left);
  });
});

describe('leaving and entering the Wake', () => {
  it('emits `wake_left` and `wake_entered` once per crossing, with the band', () => {
    const world = createWorld(options());
    const seen: string[] = [];
    for (const d of [
      1,
      2,
      WAKE.radius + 1,
      WAKE.far + 1,
      WAKE.lost + 1,
      WAKE.far + 1,
      3,
      4,
      WAKE.radius + 2,
    ]) {
      standAt(world, d);
      step(world, NEUTRAL_FRAME);
      for (const e of world.events)
        if (e.type === 'wake_left' || e.type === 'wake_entered') seen.push(`${e.type}:${e.ref}`);
      expect(world.wake.band).toBe(wakeBand(world));
    }
    expect(seen).toEqual(['wake_left:exploring', 'wake_entered:wake', 'wake_left:exploring']);
  });
});

describe('the colossus and the bands', () => {
  it('never slows while the Wayfarer is inside the Wake or exploring; waits while it is far or lost', () => {
    for (const d of [0.5, WAKE.radius, WAKE.far]) {
      const world = createWorld(options());
      for (let i = 0; i < 4 * STEPS_PER_SECOND; i++) {
        standAt(world, d);
        step(world, NEUTRAL_FRAME);
        expect(world.colossus.speed).toBe(colossus.walkSpeed);
      }
    }
    for (const d of [WAKE.far + 0.01, WAKE.lost + 1]) {
      const world = createWorld(options());
      for (let i = 0; i < 4 * STEPS_PER_SECOND; i++) {
        standAt(world, d);
        step(world, NEUTRAL_FRAME);
      }
      expect(world.colossus.speed).toBe(colossus.walkSpeed * WAKE.waitSpeed);
    }
  });
});

describe('a waiting colossus', () => {
  it('holds at `holds` of its vitality while the Wayfarer is far or lost, and no longer once it comes back', () => {
    const world = createWorld(options());
    const c = world.colossus;
    const floor = Math.ceil(c.maxVitality * WAKE.holds);
    standAt(world, WAKE.far);
    expect(vitalityFloor(world)).toBe(0);
    standAt(world, WAKE.far + 0.01);
    expect(vitalityFloor(world)).toBe(floor);
    c.vitality = floor + 10;
    expect(hitColossus(world, blow(1_000), 'legs')).toBe(10);
    expect(c.vitality).toBe(floor);
    expect(hitColossus(world, blow(1_000), 'legs')).toBe(0);
    standAt(world, WAKE.lost + 1);
    expect(hitColossus(world, blow(1_000))).toBe(0);
    // Already below it, it holds where it stands.
    c.vitality = floor - 50;
    expect(hitColossus(world, blow(1_000))).toBe(0);
    standAt(world, WAKE.far);
    expect(hitColossus(world, blow(1_000))).toBe(floor - 50);
    expect(c.vitality).toBe(0);
  });

  it('meets the Hollow by its walk: the encounter clock runs at its share of walking speed', () => {
    const world = hollowWorld('clock');
    const e = world.encounter;
    standAt(world, 1);
    step(world, NEUTRAL_FRAME);
    expect(e.clock).toBe(1);
    for (let i = 0; i < 2 * STEPS_PER_SECOND; i++) {
      standAt(world, WAKE.lost + 1);
      step(world, NEUTRAL_FRAME);
    }
    const before = e.clock;
    standAt(world, WAKE.lost + 1);
    step(world, NEUTRAL_FRAME);
    expect(e.clock - before).toBe(TEST_COLOSSUS.wake.waitSpeed);
  });
});
