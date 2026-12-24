// The skills' tests: the three skills with the design's numbers (docs/game/03-wayfarer.md#skills) under the test
// Wayfarer's ids, a world holding them, a table of bodies and the step with the skills in their place (after steering),
// as the world will run them once they are wired in. Not exported from the package.
import type { Skill } from '@ww/shared/schemas';
import { clearEvents } from '../../events';
import { TEST_CONTENT, TEST_WAYFARER, testOptions } from '../../fixtures';
import { type InputFrame, NEUTRAL_FRAME, sanitizeFrame } from '../../input';
import { SYSTEMS } from '../../step';
import { createWorld, type World } from '../../world';
import { runSkills } from './run';
import type { SkillOf, SkillsState } from './state';
import type { SkillTargets } from './targets';

export const TEST_DASH: SkillOf<'dash'> = {
  id: TEST_WAYFARER.skills.dash,
  name: 'skill.test_dash.name',
  hint: 'skill.test_dash.hint',
  slot: 'dash',
  cooldown: 300,
  action: { kind: 'dash', distance: 5, steps: 11, invulnerable: true },
};

export const TEST_BURST: SkillOf<'burst'> = {
  id: TEST_WAYFARER.skills.burst,
  name: 'skill.test_burst.name',
  hint: 'skill.test_burst.hint',
  slot: 'burst',
  cooldown: 600,
  action: { kind: 'burst', radius: 3.5, damage: 30, knockback: 1.5, windup: 6 },
};

export const TEST_MARK: SkillOf<'mark'> = {
  id: TEST_WAYFARER.skills.mark,
  name: 'skill.test_mark.name',
  hint: 'skill.test_mark.hint',
  slot: 'mark',
  cooldown: 900,
  action: { kind: 'mark', range: 9, response: { inWake: 45, outside: 90 }, reach: 40, nearCooldown: 0.8 },
};

/** A world at step 0 with the test skills (any of them replaced). */
export function skillsWorld(seed: string | number = 'skills', ...replace: Skill[]): World {
  const skills: Record<string, Skill> = {};
  for (const s of [TEST_DASH, TEST_BURST, TEST_MARK, ...replace]) skills[s.id] = s;
  return createWorld({ ...testOptions(seed), content: { ...TEST_CONTENT, skills } });
}

export interface Body {
  x: number;
  z: number;
  r?: number;
  h?: number;
  armour?: number;
  mass?: number;
  priority?: number;
}

export type TestTargets = SkillTargets & {
  x: Float64Array;
  z: Float64Array;
  health: Float64Array;
  shoves: { index: number; dx: number; dz: number }[];
};

/** A table of bodies placed relative to the Wayfarer, recording the shoves it is given. */
export function bodies(world: World, list: Body[]): TestTargets {
  const w = world.wayfarer;
  const shoves: TestTargets['shoves'] = [];
  return {
    count: list.length,
    x: Float64Array.from(list, (b) => w.x + b.x),
    z: Float64Array.from(list, (b) => w.z + b.z),
    radius: Float64Array.from(list, (b) => b.r ?? 0),
    health: Float64Array.from(list, (b) => b.h ?? 1000),
    armour: Float64Array.from(list, (b) => b.armour ?? 0),
    mass: Float64Array.from(list, (b) => b.mass ?? 0),
    priority: Float64Array.from(list, (b) => b.priority ?? 0),
    shoves,
    shove(index, dx, dz) {
      shoves.push({ index, dx, dz });
    },
  };
}

/** A frame with these buttons and nothing else. */
export function press(buttons: number, rest: Partial<InputFrame> = {}): InputFrame {
  return { ...NEUTRAL_FRAME, ...rest, buttons };
}

/** One step with the skills run after the `wayfarer` system, as `step` will run them. Returns the burst's hits. */
export function stepSkills(
  world: World,
  frame: InputFrame,
  state: SkillsState,
  targets?: SkillTargets,
): number[] {
  clearEvents(world.eventBuffer);
  const f = sanitizeFrame(frame);
  let hits: number[] = [];
  for (const system of SYSTEMS) {
    system.run(world, f);
    if (system.name === 'wayfarer') hits = runSkills(world, f, state, targets);
  }
  world.step++;
  return hits;
}
