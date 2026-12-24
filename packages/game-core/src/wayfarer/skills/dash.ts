// Dash (docs/game/03-wayfarer.md#skills): `distance` m in the stick's direction, or the facing without input, spread
// evenly over `steps` steps. While it runs it sets the Wayfarer's velocity after steering (the movement system moves it,
// sliding along walls) and faces it; with `invulnerable` nothing hurts it from the step it starts to its last (its mercy
// is held to then, so the damage path refuses every hit) and no knockback carries it. At the end its speed is brought
// back to its top speed, so it does not slide on.
import { datan2, dcos, dsin } from '@ww/shared';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { frameMove, type InputFrame } from '../../input';
import { emit, type World } from '../../world';
import { type SkillsState, startCooldown } from './state';

/** Starts the dash this step: its direction, the cooldown, the mercy, `skill_used`. */
export function startDash(world: World, state: SkillsState, frame: InputFrame): void {
  const w = world.wayfarer;
  const action = state.dash.action;
  const move = frameMove(frame);
  if (move.strength > 0) {
    state.dashX = move.x;
    state.dashZ = move.z;
  } else {
    state.dashX = dsin(w.facing);
    state.dashZ = dcos(w.facing);
  }
  state.dashSteps = action.steps;
  state.dashLast = world.step + action.steps - 1;
  startCooldown(state, 'dash', state.dash.cooldown);
  if (action.invulnerable) w.mercyUntil = Math.max(w.mercyUntil, world.step + action.steps - 1);
  emit(world, 'skill_used', w.x, w.z, { amount: action.steps, ref: state.dash.id });
}

/** The dash's part of a step: one step of its move while it runs, its speed settled once it is over. */
export function runDash(world: World, state: SkillsState): void {
  const w = world.wayfarer;
  if (state.dashSteps > 0) {
    const speed = (state.dash.action.distance / state.dash.action.steps) * STEPS_PER_SECOND;
    w.vx = state.dashX * speed;
    w.vz = state.dashZ * speed;
    w.facing = datan2(state.dashX, state.dashZ);
    if (state.dash.action.invulnerable) {
      w.kx = 0;
      w.kz = 0;
      w.knockSteps = 0;
    }
    state.dashSteps--;
    return;
  }
  const top = world.wayfarerDef.speed;
  const v2 = w.vx * w.vx + w.vz * w.vz;
  if (v2 > top * top) {
    const k = top / Math.sqrt(v2);
    w.vx *= k;
    w.vz *= k;
  }
}
