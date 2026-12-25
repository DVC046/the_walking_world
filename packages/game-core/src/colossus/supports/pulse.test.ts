// The Resonance Pulse (docs/game/04-colossus.md#supports): it starts when the Wayfarer is low inside the Wake (not at
// the share, not outside the Wake, not without the energy, not while resting); its wave burns and shoves the Hollow in
// it and heals the Wayfarer without shoving it; a fall's lift is its wave, whatever its rest, and sets the Wayfarer down
// beside the colossus; equal runs hash alike.
import type { Support } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { hashWorld } from '../../hash';
import { place } from '../../hollow/fixtures';
import { NEUTRAL_FRAME } from '../../input';
import { LIFT_HEALTH, LIFT_STEPS } from '../../objective/system';
import { step } from '../../step';
import { LANDING_RINGS } from '../../wayfarer/recall';
import type { World } from '../../world';
import { eventsOf, postWorld, TEST_LIGHT_POST } from '../combat/fixtures';

const TEST_PULSE: Support = {
  id: 'test_pulse',
  name: 'support.test_pulse.name',
  hint: 'support.test_pulse.hint',
  trigger: { kind: 'wayfarer_low', below: 0.4 },
  energy: 30,
  cooldown: 1200,
  windup: 40,
  action: { kind: 'pulse', radius: 12, damage: 40, knockback: 2, heal: 30 },
};
const pulse = TEST_PULSE.action.kind === 'pulse' ? TEST_PULSE.action : undefined;
if (!pulse) throw new Error('the test pulse');

/** The posts' world with the pulse among the test colossus's supports (its index 2). */
function pulseWorld(seed = 'pulse'): World {
  return postWorld(seed, [TEST_PULSE]);
}

/** Steps until `type` with `ref` is emitted (the step it was emitted in), at most `limit`; −1 for never. */
function until(world: World, type: string, ref: string, limit: number): number {
  for (let i = 0; i < limit; i++) {
    step(world, NEUTRAL_FRAME);
    if (eventsOf(world, type).some((e) => e.ref === ref)) return world.step - 1;
  }
  return -1;
}

/** The Wayfarer at `share` of its health. */
function hurt(world: World, share: number): void {
  const w = world.wayfarer;
  w.health = Math.floor(w.maxHealth * share);
}

describe('the Resonance Pulse', () => {
  it('starts when the Wayfarer is low in the Wake: its energy, a wave round the centre, the strike after its wind-up', () => {
    const world = pulseWorld();
    const c = world.colossus;
    const w = world.wayfarer;
    step(world, NEUTRAL_FRAME);
    const near = place(world, TEST_LIGHT_POST.id, c.x - 5, c.z + 4);
    const far = place(world, TEST_LIGHT_POST.id, c.x - 6, c.z + 13);
    expect(eventsOf(world, 'support_charged')).toHaveLength(0);
    hurt(world, 0.35);
    const health = w.health;
    const energy = c.energy;
    step(world, NEUTRAL_FRAME);
    const charged = eventsOf(world, 'support_charged');
    expect(charged).toHaveLength(1);
    expect(charged[0]).toMatchObject({ subject: 2, amount: TEST_PULSE.windup, ref: TEST_PULSE.id });
    expect(charged[0]?.shape).toMatchObject({ kind: 'circle', radius: pulse.radius });
    expect(c.energy).toBeLessThan(energy - TEST_PULSE.energy + 1);
    const started = world.step - 1;

    const t = world.hollow.table;
    const nx = t.x[near] ?? 0;
    const nz = t.z[near] ?? 0;
    const wx = w.x;
    const wz = w.z;
    const fired = until(world, 'support_fired', TEST_PULSE.id, 100);
    expect(fired).toBe(started + TEST_PULSE.windup);
    expect(t.health[near]).toBe(TEST_LIGHT_POST.health - pulse.damage);
    expect(t.health[far]).toBe(TEST_LIGHT_POST.health);
    // The Wayfarer is healed and stays where it stood.
    expect(w.health).toBe(health + pulse.heal);
    expect(w.x).toBe(wx);
    expect(w.z).toBe(wz);
    expect(world.supports[2]?.cooldown).toBe(TEST_PULSE.cooldown);
    // Shoved out from the wave's centre over the next steps, half its knockback for its mass.
    for (let i = 0; i < 30; i++) step(world, NEUTRAL_FRAME);
    expect(Math.hypot((t.x[near] ?? 0) - nx, (t.z[near] ?? 0) - nz)).toBeCloseTo(pulse.knockback / 2, 1);
    expect(w.x).toBe(wx);
  });

  it('waits at the share, outside the Wake, without the energy and while it rests', () => {
    const at = pulseWorld();
    hurt(at, 0.4);
    expect(until(at, 'support_charged', TEST_PULSE.id, 5)).toBe(-1);

    const outside = pulseWorld();
    outside.wayfarer.z = outside.colossus.z + outside.colossusDef.wake.radius + 4;
    hurt(outside, 0.2);
    expect(until(outside, 'support_charged', TEST_PULSE.id, 5)).toBe(-1);

    const empty = pulseWorld();
    empty.colossus.energy = TEST_PULSE.energy - 5;
    hurt(empty, 0.2);
    expect(until(empty, 'support_charged', TEST_PULSE.id, 5)).toBe(-1);

    const resting = pulseWorld();
    hurt(resting, 0.2);
    expect(until(resting, 'support_fired', TEST_PULSE.id, 60)).toBeGreaterThan(0);
    hurt(resting, 0.2);
    expect(until(resting, 'support_charged', TEST_PULSE.id, 120)).toBe(-1);
    (resting.supports[2] as { cooldown: number }).cooldown = 1;
    expect(until(resting, 'support_charged', TEST_PULSE.id, 3)).toBeGreaterThan(0);
  });

  it('is the lift: a fall winds it up for the lift whatever its rest, its wave lands it beside the colossus', () => {
    const world = pulseWorld('lift');
    const c = world.colossus;
    const w = world.wayfarer;
    step(world, NEUTRAL_FRAME);
    const near = place(world, TEST_LIGHT_POST.id, c.x - 5, c.z + 4);
    (world.supports[2] as { cooldown: number }).cooldown = 900;
    w.health = 0;
    const energy = c.energy;
    step(world, NEUTRAL_FRAME);
    const fell = world.step - 1;
    const charged = eventsOf(world, 'support_charged');
    expect(charged).toHaveLength(1);
    expect(charged[0]).toMatchObject({ subject: 2, amount: LIFT_STEPS, ref: TEST_PULSE.id });
    // Only the lift's energy is paid (the step's regen aside).
    expect(c.energy).toBeGreaterThan(energy - world.colossusDef.coreEnergy.lift - 1e-9);
    expect(c.energy).toBeLessThan(energy - world.colossusDef.coreEnergy.lift + 1);

    const fired = until(world, 'support_fired', TEST_PULSE.id, LIFT_STEPS + 5);
    expect(fired).toBe(fell + LIFT_STEPS);
    expect(eventsOf(world, 'wayfarer_lifted')).toHaveLength(1);
    expect(world.hollow.table.health[near]).toBe(TEST_LIGHT_POST.health - pulse.damage);
    expect(w.health).toBe(Math.ceil(w.maxHealth * LIFT_HEALTH));
    const d = Math.hypot(w.x - c.x, w.z - c.z);
    expect(d).toBeGreaterThan(LANDING_RINGS[0] - 1e-6);
    expect(d).toBeLessThan(world.colossusDef.wake.radius);
    expect(w.facing).toBe(c.heading);
  });

  it('lifts beside the colossus without a wave when it has no pulse', () => {
    const world = postWorld('bare');
    const c = world.colossus;
    world.wayfarer.health = 0;
    for (let i = 0; i <= LIFT_STEPS; i++) step(world, NEUTRAL_FRAME);
    expect(world.objective.lifted).toBe(1);
    expect(eventsOf(world, 'support_charged')).toHaveLength(0);
    expect(Math.hypot(world.wayfarer.x - c.x, world.wayfarer.z - c.z)).toBeGreaterThan(
      LANDING_RINGS[0] - 1e-6,
    );
  });

  it('hashes equal runs alike, a pulse and a lift included', () => {
    const run = () => {
      const world = pulseWorld('same');
      step(world, NEUTRAL_FRAME);
      place(world, TEST_LIGHT_POST.id, world.colossus.x - 5, world.colossus.z + 4);
      hurt(world, 0.3);
      for (let i = 0; i < 60; i++) step(world, NEUTRAL_FRAME);
      world.wayfarer.health = 0;
      for (let i = 0; i < LIFT_STEPS + 10; i++) step(world, NEUTRAL_FRAME);
      return hashWorld(world);
    };
    expect(run()).toBe(run());
  });
});
