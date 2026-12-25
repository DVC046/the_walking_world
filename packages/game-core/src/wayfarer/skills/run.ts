// The skills' part of a step (docs/systems/skills.md), after steering in the `wayfarer` system: rests count
// down, this step's presses enter the buffer, every slot whose press is waiting fires once it is ready (dash, burst,
// mark, in that order), then the dash under way moves, the dashes' lines of light burn (`trail.ts`) and the wind-up
// counts down. A press waits `BUFFER_STEPS` steps beyond its own; holding a button presses it once. A Wayfarer that is
// down uses nothing: its presses, a dash and a wind-up under way are dropped (the lines laid still burn).

import type { InputFrame } from '../../input';
import { Button } from '../../input';
import { isCarrying } from '../../pickups/system';
import type { World } from '../../world';
import { runBurst, startBurst } from './burst';
import { runDash, startDash } from './dash';
import { placeMark } from './mark';
import { BUFFER_STEPS, SKILL_SLOTS, type SkillsState } from './state';
import { NO_TARGETS, type SkillTargets } from './targets';
import { runTrail } from './trail';

/** Whether a slot could fire now (ready, and nothing of its own under way). */
function ready(state: SkillsState, slot: (typeof SKILL_SLOTS)[number]): boolean {
  if (state.slots[slot].cooldown > 0) return false;
  if (slot === 'dash') return state.dashSteps === 0;
  if (slot === 'burst') return state.windup === 0;
  return true;
}

/** Runs the skills for this step. Returns the bodies the burst hit this step. */
export function runSkills(
  world: World,
  frame: InputFrame,
  state: SkillsState,
  targets: SkillTargets = NO_TARGETS,
): number[] {
  for (const slot of SKILL_SLOTS) {
    const s = state.slots[slot];
    if (s.cooldown > 0) s.cooldown--;
  }
  if (world.wayfarer.health <= 0) {
    for (const slot of SKILL_SLOTS) state.slots[slot].buffer = 0;
    state.dashSteps = 0;
    state.dashLast = -1;
    state.windup = 0;
    runTrail(world, state, targets);
    return [];
  }
  const pressed = world.input.pressed;
  for (const slot of SKILL_SLOTS) {
    const s = state.slots[slot];
    if (pressed & Button[slot]) s.buffer = BUFFER_STEPS + 1;
    if (s.buffer === 0) continue;
    let fired = false;
    // Carrying a relic, Dash is locked: a press waits out its buffer.
    if (ready(state, slot) && !(slot === 'dash' && isCarrying(world))) {
      if (slot === 'dash') startDash(world, state, frame);
      else if (slot === 'burst') startBurst(world, state);
      fired = slot !== 'mark' || placeMark(world, state, frame, targets);
    }
    if (fired) {
      s.buffer = 0;
      s.uses++;
    } else s.buffer--;
  }
  runDash(world, state);
  runTrail(world, state, targets);
  return runBurst(world, state, targets);
}
