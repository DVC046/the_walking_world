// Dash (docs/game/03-wayfarer.md#skills): 5 m over 11 steps along the stick or the facing, its speed settled after,
// the cooldown in steps, and nothing touching the Wayfarer while it runs.

import { describe, expect, it } from 'vitest';
import { circle } from '../../attack/shape';
import { startAttack } from '../../attack/system';
import { Button, NEUTRAL_FRAME } from '../../input';
import { press, skillsWorld, stepSkills, TEST_DASH } from './fixtures';
import { createSkillsState } from './state';

const NORTH = { y: 127 };

describe('the dash', () => {
  it('goes its distance over its steps along the stick', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    const z0 = world.wayfarer.z;
    stepSkills(world, press(Button.dash, NORTH), state);
    expect(world.events.find((e) => e.type === 'skill_used')?.ref).toBe(TEST_DASH.id);
    for (let i = 1; i < 11; i++) stepSkills(world, { ...NEUTRAL_FRAME, ...NORTH }, state);
    expect(state.dashSteps).toBe(0);
    expect(world.wayfarer.z - z0).toBeCloseTo(5, 9);
    expect(world.wayfarer.x).toBeCloseTo(12, 9);
    // Then it runs on at its top speed, no faster.
    stepSkills(world, { ...NEUTRAL_FRAME, ...NORTH }, state);
    expect(Math.hypot(world.wayfarer.vx, world.wayfarer.vz)).toBeCloseTo(5.5, 9);
  });

  it('goes along the facing without input', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    world.wayfarer.facing = Math.PI / 2;
    const x0 = world.wayfarer.x;
    stepSkills(world, press(Button.dash), state);
    for (let i = 1; i < 11; i++) stepSkills(world, NEUTRAL_FRAME, state);
    expect(world.wayfarer.x - x0).toBeCloseTo(5, 5);
    expect(world.wayfarer.facing).toBeCloseTo(Math.PI / 2, 5);
  });

  it('rests its cooldown in steps', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    stepSkills(world, press(Button.dash, NORTH), state);
    // Ready again exactly `cooldown` steps after the press.
    while (world.step < TEST_DASH.cooldown) {
      expect(state.slots.dash.cooldown).toBeGreaterThan(0);
      stepSkills(world, NEUTRAL_FRAME, state);
    }
    stepSkills(world, press(Button.dash), state);
    expect(state.slots.dash.uses).toBe(2);
    expect(state.slots.dash.cooldown).toBe(TEST_DASH.cooldown);
  });
});

/** A wide blow at the Wayfarer striking at step 60; a dash (or none) pressed at `dashAt`. Returns its health. */
function blowDuring(dashAt: number, invulnerable = true): number {
  const dash: typeof TEST_DASH = { ...TEST_DASH, action: { ...TEST_DASH.action, invulnerable } };
  const world = skillsWorld('dash-hit', dash);
  const state = createSkillsState(world);
  const w = world.wayfarer;
  const attack = startAttack(world, {
    owner: -1,
    shape: circle(w.x, w.z, 10),
    warn: 60,
    rest: 60,
    damage: 20,
    colossusDamage: 0,
  });
  expect(attack.strikeAt).toBe(60);
  while (world.step <= 61)
    stepSkills(world, world.step === dashAt ? press(Button.dash) : NEUTRAL_FRAME, state);
  return w.health;
}

describe('dashing through a hit', () => {
  it('leaves the Wayfarer untouched while it runs', () => {
    expect(blowDuring(-1)).toBe(80);
    expect(blowDuring(55)).toBe(100);
    // The last step of the dash still counts; the step after does not.
    expect(blowDuring(60 - TEST_DASH.action.steps + 1)).toBe(100);
    expect(blowDuring(60 - TEST_DASH.action.steps)).toBe(80);
  });

  it('is hurt when the dash is not invulnerable', () => {
    expect(blowDuring(55, false)).toBe(80);
  });
});
