// The supports (docs/game/04-colossus.md#supports): Groundbreaker answers the mark (energy, wind-up, area, stun, the
// interrupted maul) and fails with half the mark's rest back; a broken arm forbids it; the Defensive Sweep when three
// attack the legs, on their side; equal runs hash alike.
import { describe, expect, it } from 'vitest';
import { planAttack } from '../../attack/plan';
import { findAttack, startAttack } from '../../attack/system';
import { hitColossus } from '../../damage';
import { TEST_MARK, TEST_SLAM, TEST_SWEEP } from '../../fixtures';
import { hashWorld } from '../../hash';
import { hollowWorld, TEST_WAVES } from '../../hollow/fixtures';
import { Button, NEUTRAL_FRAME } from '../../input';
import { step } from '../../step';
import type { World } from '../../world';
import { eventsOf, posts, postWorld, press, TEST_LIGHT_POST } from '../combat/fixtures';
import { attackersAt } from './run';

const slam = TEST_SLAM.action.kind === 'slam' ? TEST_SLAM.action : undefined;
const sweep = TEST_SWEEP.action.kind === 'sweep' ? TEST_SWEEP.action : undefined;
if (!slam || !sweep) throw new Error('the test supports');
const markRest = Math.round(TEST_MARK.cooldown * TEST_MARK.action.nearCooldown);

/** Steps until `type` is emitted (the step it was emitted in), at most `limit`; −1 for never. */
function until(world: World, type: string, limit: number, frame = NEUTRAL_FRAME): number {
  for (let i = 0; i < limit; i++) {
    step(world, frame);
    if (eventsOf(world, type).length) return world.step - 1;
  }
  return -1;
}

describe('Groundbreaker', () => {
  it('answers the mark: its energy at once, its blow at the answer, on the marked place', () => {
    const world = postWorld();
    const w = world.wayfarer;
    // Three on the place 4 m ahead of the Wayfarer, one beyond the blow (and beyond the mark's range).
    const near = posts(
      world,
      [
        [12, 10],
        [12.6, 10],
        [12, 10.6],
      ],
      TEST_LIGHT_POST.id,
    );
    const [far] = posts(world, [[12, 15.5]]);
    step(world, press(Button.mark));
    const charged = eventsOf(world, 'support_charged');
    expect(charged).toHaveLength(1);
    expect(charged[0]).toMatchObject({
      subject: 0,
      amount: TEST_MARK.action.response.inWake,
      ref: TEST_SLAM.id,
    });
    expect(charged[0]?.shape).toMatchObject({ kind: 'circle', x: 12, z: 10, radius: slam.radius });
    expect(world.colossus.energy).toBeCloseTo(world.colossus.maxEnergy - TEST_SLAM.energy, 9);

    const fired = until(world, 'support_fired', 100);
    expect(fired).toBe(world.skills.answerAt);
    expect(fired).toBeGreaterThanOrEqual(TEST_SLAM.windup);
    const t = world.hollow.table;
    for (const i of near) {
      expect(t.health[i]).toBe(500 - slam.damage);
      expect(t.stunUntil[i]).toBe(fired + slam.stun - 1);
      expect(t.knockSteps[i]).toBeGreaterThan(0);
    }
    expect(t.health[far ?? -1]).toBe(500);
    // The Wayfarer stood on the blow's edge: pushed, never hurt.
    expect(w.health).toBe(100);
    expect(w.knockSteps).toBeGreaterThan(0);
    expect(world.skills.slots.mark.cooldown).toBe(markRest - fired);
  });

  it('holds what it stuns where it stands', () => {
    const world = postWorld();
    world.wayfarer.z = 9; // the post's prey
    const [i] = posts(world, [[13, 12]], TEST_LIGHT_POST.id);
    const t = world.hollow.table;
    t.stunUntil[i ?? 0] = 200;
    const before = { x: t.x[i ?? 0], z: t.z[i ?? 0] };
    for (let s = 0; s < 30; s++) step(world, NEUTRAL_FRAME);
    expect(t.attack[i ?? 0]).toBe(-1);
    expect({ x: t.x[i ?? 0], z: t.z[i ?? 0] }).toEqual(before);
  });

  it("interrupts a breaker's maul under way", () => {
    const world = postWorld();
    const [i] = posts(world, [[12, 10]]);
    const c = world.colossus;
    const maul = {
      kind: 'maul',
      zone: 'arms',
      colossusDamage: 60,
      stability: 50,
      radius: 1.5,
      warn: 120,
      cooldown: 120,
    } as const;
    const attack = startAttack(world, planAttack(maul, 12, 10, c.x, c.z, i));
    world.hollow.table.attack[i ?? 0] = attack.id;
    step(world, press(Button.mark));
    until(world, 'support_fired', 100);
    expect(findAttack(world, attack.id)).toBeUndefined();
    expect(world.hollow.table.attack[i ?? 0]).toBe(-1);
    for (let s = world.step; s <= attack.strikeAt + 1; s++) step(world, NEUTRAL_FRAME);
    expect(c.zones.every((z) => z.integrity === z.maxIntegrity)).toBe(true);
    expect(c.stability).toBe(c.maxStability);
  });

  it('fails without energy: no blow, half the mark’s rest back', () => {
    const world = postWorld();
    world.colossus.energy = TEST_SLAM.energy - 1;
    step(world, press(Button.mark));
    expect(eventsOf(world, 'support_charged')).toHaveLength(0);
    expect(eventsOf(world, 'support_failed')[0]).toMatchObject({ subject: 0, ref: TEST_SLAM.id });
    expect(world.skills.slots.mark.cooldown).toBe(markRest - Math.round(markRest / 2));
    expect(until(world, 'support_fired', 120)).toBe(-1);
  });

  it('is forbidden by a broken arm, before and during its wind-up', () => {
    const world = postWorld();
    const arms = world.colossus.zones.find((z) => z.zone === 'arms');
    if (!arms) throw new Error('no arms');
    step(world, press(Button.mark));
    expect(eventsOf(world, 'support_charged')).toHaveLength(1);
    hitColossus(world, { amount: 1000, x: 0, z: 0, knockback: 0, source: -1 }, 'arms');
    expect(arms.broken).toBe(true);
    expect(until(world, 'support_failed', 5)).toBe(1);
    expect(until(world, 'support_fired', 100)).toBe(-1);

    const again = postWorld();
    const a = again.colossus.zones.find((z) => z.zone === 'arms');
    if (!a) throw new Error('no arms');
    a.integrity = 0;
    a.broken = true;
    step(again, press(Button.mark));
    expect(eventsOf(again, 'support_failed')).toHaveLength(1);
    expect(again.colossus.energy).toBeCloseTo(again.colossus.maxEnergy, 9);
  });
});

describe('the Defensive Sweep', () => {
  /** A world with posts at the fore feet (standing at (9.6, 1.8) and (14.4, 4.2)): `left` at the left, `right` the right. */
  function legs(left: number, right: number): World {
    const world = postWorld();
    world.wayfarer.z = 30; // away, so the posts go for the colossus
    const at: [number, number][] = [];
    for (let k = 0; k < left; k++) at.push([8.1, 0.5 + k * 1.3]);
    for (let k = 0; k < right; k++) at.push([15.9, 4.2 + k * 1.3]);
    posts(world, at);
    return world;
  }

  it('sweeps the side with the most attackers once three are at its legs', () => {
    const world = legs(3, 1);
    step(world, NEUTRAL_FRAME);
    expect(attackersAt(world, 'legs')).toEqual({ left: 3, right: 1 });
    const energy = world.colossus.energy;
    const started = until(world, 'support_charged', 5);
    expect(started).toBe(1);
    const charged = eventsOf(world, 'support_charged')[0];
    expect(charged).toMatchObject({ subject: 1, amount: TEST_SWEEP.windup, ref: TEST_SWEEP.id });
    expect(charged?.shape).toMatchObject({ kind: 'line', length: sweep.length, width: sweep.width });
    expect(charged?.x).toBeLessThan(world.colossus.x);
    const c = world.colossus;
    expect(c.energy).toBeCloseTo(Math.min(c.maxEnergy, energy + 1.5 / 60) - TEST_SWEEP.energy, 9);

    expect(until(world, 'support_fired', 100)).toBe(started + TEST_SWEEP.windup);
    const hit = eventsOf(world, 'hit').filter((e) => e.ref === TEST_SWEEP.id);
    expect(hit.map((e) => e.subject)).toEqual([0, 1, 2]);
    expect(hit.every((e) => e.amount === sweep.damage)).toBe(true);
    expect(world.supports[1]?.cooldown).toBe(TEST_SWEEP.cooldown);
  });

  it('waits for three, and for its energy', () => {
    expect(until(legs(2, 0), 'support_charged', 120)).toBe(-1);
    const poor = legs(3, 0);
    poor.colossus.energy = TEST_SWEEP.energy - 1;
    // 1.5 a second: the one missing takes 40 steps.
    const started = until(poor, 'support_charged', 100);
    expect(started).toBeGreaterThanOrEqual(39);
    expect(started).toBeLessThanOrEqual(40);
  });
});

describe('the supports in a run', () => {
  function run(seed: string): string {
    const world = hollowWorld(seed, TEST_WAVES);
    for (let s = 0; s < 2400; s++) step(world, s % 300 === 100 ? press(Button.mark) : NEUTRAL_FRAME);
    return hashWorld(world);
  }

  it('give equal hashes for equal runs, another for another seed', () => {
    expect(run('a')).toBe(run('a'));
    expect(run('a')).not.toBe(run('b'));
  });
});
