// Arc Burst (docs/game/03-wayfarer.md#skills): it strikes after its wind-up, the ring's edge, its damage through armour,
// the knockback away from the Wayfarer scaled by mass, and its cooldown.

import { describe, expect, it } from 'vitest';
import { Button, NEUTRAL_FRAME } from '../../input';
import { bodies, press, skillsWorld, stepSkills, TEST_BURST } from './fixtures';
import { createSkillsState } from './state';

const { radius, damage, knockback, windup } = TEST_BURST.action;

describe('arc burst', () => {
  it('strikes after its wind-up, every body the ring reaches', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    const targets = bodies(world, [
      { x: 1, z: 0 },
      { x: 0, z: -(radius + 0.1), r: 0.2 }, // its edge inside
      { x: -(radius + 0.3), z: 0, r: 0.2 }, // its edge outside
      { x: 2, z: 2, armour: 0.5 },
      { x: 0, z: 1, h: 0 }, // fallen
    ]);
    const hitsAt: number[][] = [];
    hitsAt.push(stepSkills(world, press(Button.burst), state, targets));
    expect(world.events.find((e) => e.type === 'skill_used')?.amount).toBe(windup);
    for (let i = 0; i < windup; i++) hitsAt.push(stepSkills(world, NEUTRAL_FRAME, state, targets));
    expect(hitsAt.slice(0, windup).every((h) => h.length === 0)).toBe(true);
    expect(hitsAt[windup]).toEqual([0, 1, 3]);
    const swung = world.events.find((e) => e.type === 'swung');
    expect(swung?.ref).toBe(TEST_BURST.id);
    expect(swung?.shape).toMatchObject({ kind: 'circle', radius });
    expect(Array.from(targets.health)).toEqual([1000 - damage, 1000 - damage, 1000, 1000 - damage / 2, 0]);
  });

  it('shoves each body away from the Wayfarer by its mass', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    const targets = bodies(world, [
      { x: 2, z: 0 },
      { x: 0, z: -2, mass: 0.5 },
      { x: 0, z: 2, mass: 1 },
    ]);
    stepSkills(world, press(Button.burst), state, targets);
    for (let i = 0; i < windup; i++) stepSkills(world, NEUTRAL_FRAME, state, targets);
    expect(targets.shoves).toHaveLength(2);
    expect(targets.shoves[0]?.index).toBe(0);
    expect(targets.shoves[0]?.dx).toBeCloseTo(knockback, 9);
    expect(targets.shoves[0]?.dz).toBeCloseTo(0, 9);
    expect(targets.shoves[1]?.index).toBe(1);
    expect(targets.shoves[1]?.dz).toBeCloseTo(-knockback / 2, 9);
  });

  it('rests its cooldown from the press', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    stepSkills(world, press(Button.burst), state);
    while (world.step < TEST_BURST.cooldown) stepSkills(world, press(Button.burst), state);
    expect(state.slots.burst.uses).toBe(1);
    stepSkills(world, NEUTRAL_FRAME, state);
    stepSkills(world, press(Button.burst), state);
    expect(state.slots.burst.uses).toBe(2);
  });
});
