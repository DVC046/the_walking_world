// The Guardian's Mark (docs/game/03-wayfarer.md#skills, 14-controls.md#rules): auto-aim on a set of groups, the aimed
// mark's snap and range, the response and cooldown in and out of the Wake, the colossus's reach, `mark_placed`.
import type { Support } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { Button, NEUTRAL_FRAME, quantizeAim } from '../../input';
import { createWorld } from '../../world';
import { type Body, bodies, press, skillsWorld, stepSkills, TEST_MARK } from './fixtures';
import { aimMark, MARK_AHEAD, MARK_GROUP_RADIUS, markGroupRadius } from './mark';
import { createSkillsState } from './state';

const action = TEST_MARK.action;

/** `n` bodies packed round (x, z), the first on it. */
function group(x: number, z: number, n: number, extra: Partial<Body> = {}): Body[] {
  return Array.from({ length: n }, (_, i) => ({
    x: x + (i % 2) * 0.6,
    z: z + Math.floor(i / 2) * 0.6,
    ...extra,
  }));
}

function aimAt(list: Body[], frame = NEUTRAL_FRAME) {
  const world = skillsWorld();
  const state = createSkillsState(world);
  const targets = bodies(world, list);
  const w = world.wayfarer;
  const m = aimMark(world, state, frame, targets);
  return { ...m, dx: m.x - w.x, dz: m.z - w.z };
}

describe('auto-aim', () => {
  it('takes the largest group in range', () => {
    const m = aimAt([...group(-5, 0, 3), ...group(0, 8, 4), ...group(6, 0, 2)]);
    expect(m.centre).toBe(3);
    expect(m.dx).toBeCloseTo(0, 9);
    expect(m.dz).toBeCloseTo(8, 9);
  });

  it('leaves out what is beyond range and what has fallen', () => {
    const m = aimAt([...group(0, 9.5, 6), ...group(0, -6, 4, { h: 0 }), ...group(4, 0, 2)]);
    expect(m.centre).toBe(10);
  });

  it('gives ties to an elite or a breaker, then to the nearest', () => {
    const tie = [...group(0, 4, 3), ...group(0, -7, 2), { x: 0.3, z: -7.3, priority: 1 }];
    expect(aimAt(tie).centre).toBe(3);
    // The nearest centre: the second of the western group, 4.4 m away.
    expect(aimAt([...group(0, 7, 3), ...group(-5, 0, 3)]).centre).toBe(4);
  });

  it('marks ahead with nothing in range', () => {
    const m = aimAt(group(0, 12, 5));
    expect(m.centre).toBe(-1);
    expect(m.dx).toBeCloseTo(0, 9);
    expect(m.dz).toBeCloseTo(MARK_AHEAD, 5);
  });

  it("counts a group within the radius of the colossus's answer", () => {
    const world = skillsWorld();
    expect(markGroupRadius(world)).toBe(MARK_GROUP_RADIUS);
    const slam: Support = {
      id: 'test_support',
      name: 'support.test.name',
      hint: 'support.test.hint',
      trigger: { kind: 'mark' },
      energy: 25,
      cooldown: 0,
      windup: 45,
      action: { kind: 'slam', radius: 4, damage: 120, knockback: 3, stun: 60, interrupts: true },
    };
    const withSlam = createWorld({
      map: world.map,
      start: world.start,
      seed: 'skills',
      content: { ...world.content, supports: { [slam.id]: slam } },
    });
    expect(markGroupRadius(withSlam)).toBe(4);
  });
});

describe('the aimed mark', () => {
  const aim = (x: number, z: number) => ({ ...NEUTRAL_FRAME, ...quantizeAim(x, z) });

  it('snaps to a group within 1.5 m', () => {
    const m = aimAt([...group(5.2, 0, 2), ...group(0, -6, 5)], aim(4, 0));
    expect(m.centre).toBe(0);
    expect(m.dx).toBeCloseTo(5.2, 9);
  });

  it('stays where it was aimed with no group that near', () => {
    const m = aimAt([...group(6, 0, 2)], aim(4, 0));
    expect(m.centre).toBe(-1);
    expect(m.dx).toBeCloseTo(4, 9);
    expect(m.dz).toBeCloseTo(0, 9);
  });

  it('is held to the range', () => {
    const m = aimAt([], aim(0, -20));
    expect(m.dz).toBeCloseTo(-action.range, 9);
  });
});

describe('placing the mark', () => {
  it('in the Wake: the quicker answer and the shorter cooldown', () => {
    const world = skillsWorld();
    const state = createSkillsState(world);
    const targets = bodies(world, group(2, 3, 3));
    stepSkills(world, press(Button.mark), state, targets);
    const e = world.events.find((ev) => ev.type === 'mark_placed');
    expect(e).toMatchObject({ subject: 0, amount: action.response.inWake, ref: TEST_MARK.id });
    expect(e?.x).toBe(targets.x[0]);
    expect(state.markAt).toBe(0);
    expect(state.answerAt).toBe(action.response.inWake);
    expect([state.markX, state.markZ]).toEqual([targets.x[0], targets.z[0]]);
    expect(state.slots.mark.cooldown).toBe(Math.round(TEST_MARK.cooldown * action.nearCooldown));
  });

  it('beyond the Wake: the slower answer and the full cooldown', () => {
    const world = skillsWorld();
    world.wayfarer.z = 30;
    const state = createSkillsState(world);
    stepSkills(world, press(Button.mark), state);
    expect(state.answerAt).toBe(action.response.outside);
    expect(state.slots.mark.cooldown).toBe(TEST_MARK.cooldown);
  });

  it('is refused while the colossus is out of reach, and the press drops', () => {
    const world = skillsWorld();
    world.wayfarer.z = 45;
    const state = createSkillsState(world);
    stepSkills(world, press(Button.mark), state);
    for (let i = 0; i < 10; i++) stepSkills(world, NEUTRAL_FRAME, state);
    expect(state.markAt).toBe(-1);
    expect(state.slots.mark).toMatchObject({ cooldown: 0, buffer: 0, uses: 0 });
  });
});
