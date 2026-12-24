// The skills in a step (docs/game/14-controls.md#rules): a press waits six steps for its skill, a held button presses
// once, a Wayfarer that is down uses nothing, the content must hold the skills, and equal runs give equal hashes.
import { Rng } from '@ww/shared';
import { describe, expect, it } from 'vitest';
import { Hasher, hashWorld } from '../../hash';
import { Button, type InputFrame, NEUTRAL_FRAME } from '../../input';
import { bodies, press, skillsWorld, stepSkills, TEST_BURST, TEST_DASH } from './fixtures';
import { BUFFER_STEPS, cooldownShare, createSkillsState, hashSkills, refundCooldown } from './state';

/** A dash at step 0, a second press at `again`; the step the second dash starts (−1: never, within 400 steps). */
function secondDash(again: number): number {
  const world = skillsWorld();
  const state = createSkillsState(world);
  let started = -1;
  while (world.step < 400) {
    const s = world.step;
    stepSkills(world, s === 0 || s === again ? press(Button.dash) : NEUTRAL_FRAME, state);
    if (s > 0 && started < 0 && world.events.some((e) => e.type === 'skill_used')) started = s;
  }
  return started;
}

describe('the buffer', () => {
  it('keeps a press for six steps', () => {
    const ready = TEST_DASH.cooldown;
    expect(secondDash(ready - BUFFER_STEPS)).toBe(ready);
    expect(secondDash(ready - BUFFER_STEPS - 1)).toBe(-1);
    expect(secondDash(ready + 3)).toBe(ready + 3);
  });

  it('presses a held button once', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    for (let i = 0; i < 2 * TEST_BURST.cooldown; i++) stepSkills(world, press(Button.burst), state);
    expect(state.slots.burst.uses).toBe(1);
  });
});

describe('the skills', () => {
  it('do nothing while the Wayfarer is down', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    world.wayfarer.health = 0;
    stepSkills(world, press(Button.dash | Button.burst | Button.mark), state);
    expect(world.events.filter((e) => e.type === 'skill_used' || e.type === 'mark_placed')).toEqual([]);
    expect(state.slots.dash.buffer + state.slots.burst.buffer + state.slots.mark.buffer).toBe(0);
  });

  it('refund a share of the last rest and show what is left', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    stepSkills(world, press(Button.dash), state);
    expect(cooldownShare(state, 'dash')).toBe(1);
    refundCooldown(state, 'dash', 0.5);
    expect(state.slots.dash.cooldown).toBe(TEST_DASH.cooldown / 2);
    expect(cooldownShare(state, 'dash')).toBe(0.5);
    expect(cooldownShare(state, 'burst')).toBe(0);
  });

  it("need the Wayfarer's skills in the content, each in its slot", () => {
    const world = skillsWorld();
    const { [TEST_DASH.id]: _gone, ...rest } = world.content.skills;
    expect(() => createSkillsState({ ...world, content: { ...world.content, skills: rest } })).toThrow(
      RangeError,
    );
    const swapped = { ...rest, [TEST_DASH.id]: { ...TEST_BURST, id: TEST_DASH.id } };
    expect(() => createSkillsState({ ...world, content: { ...world.content, skills: swapped } })).toThrow(
      RangeError,
    );
  });
});

/** A run with random sticks, aims and presses against a ring of bodies round the Wayfarer; the full hash. */
function blendRun(seed: string): string {
  const world = skillsWorld(seed);
  const state = createSkillsState(world);
  const n = 10;
  const targets = bodies(
    world,
    Array.from({ length: n }, (_, i) => ({ x: 0, z: 0, r: 0.3, h: 80, priority: i === 4 ? 1 : 0 })),
  );
  const input = new Rng(`${seed}/input`);
  for (let s = 0; s < 2400; s++) {
    for (let i = 0; i < n; i++) {
      const a = ((i * 36 + s) * Math.PI) / 180;
      const d = 1.5 + (i % 5) * 1.5;
      targets.x[i] = world.wayfarer.x + Math.sin(a) * d;
      targets.z[i] = world.wayfarer.z + Math.cos(a) * d;
      if ((targets.health[i] ?? 0) <= 0) targets.health[i] = 80;
    }
    const aimed = input.chance(0.5);
    const frame: InputFrame = {
      ...NEUTRAL_FRAME,
      x: input.int(-127, 127),
      y: input.int(-127, 127),
      ax: aimed ? input.int(-30, 30) : 0,
      ay: aimed ? input.int(-30, 30) : 0,
      buttons: input.chance(0.05) ? input.int(0, 7) : 0,
    };
    stepSkills(world, frame, state, targets);
  }
  expect(state.slots.dash.uses + state.slots.burst.uses + state.slots.mark.uses).toBeGreaterThan(6);
  const h = new Hasher().str(hashWorld(world));
  hashSkills(h, state);
  for (let i = 0; i < n; i++) h.f64(targets.health[i] ?? 0);
  return h.digest();
}

describe('the skills in a run', () => {
  it('give equal hashes for equal runs, another for another seed', () => {
    expect(blendRun('a')).toBe(blendRun('a'));
    expect(blendRun('a')).not.toBe(blendRun('b'));
  });
});
