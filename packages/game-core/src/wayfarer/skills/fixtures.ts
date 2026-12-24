// The skills' tests: the three skills with the design's numbers (docs/game/03-wayfarer.md#skills) under the test
// Wayfarer's ids, a world holding them, a table of bodies and the step with the skills in their place (after steering),
// as the world will run them once they are wired in. Not exported from the package.
import type { Skill } from '@ww/shared/schemas';
import { clearEvents } from '../../events';
import { TEST_BURST, TEST_CONTENT, TEST_DASH, TEST_MARK, testOptions } from '../../fixtures';
import { type InputFrame, NEUTRAL_FRAME, sanitizeFrame } from '../../input';
import { runWayfarer, SYSTEMS } from '../../step';
import { createWorld, type World } from '../../world';
import type { SkillsState } from './state';
import type { SkillTargets } from './targets';

export { TEST_BURST, TEST_DASH, TEST_MARK };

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

/**
 * One step with the `wayfarer` system running these skills on these targets (the world's own stay idle). Returns the
 * burst's hits: the `swung` event's bodies.
 */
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
    if (system.name !== 'wayfarer') system.run(world, f);
    else hits = runWayfarer(world, f, state, targets);
  }
  world.step++;
  return hits;
}
