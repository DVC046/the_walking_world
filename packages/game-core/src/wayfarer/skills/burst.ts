// Arc Burst (docs/game/03-wayfarer.md#skills): after `windup` steps a ring round the Wayfarer, where it stands then,
// strikes every Hollow any part of which lies within `radius` m: `damage` through the damage path (their armour) and a
// shove of `knockback` m straight away from the Wayfarer, scaled by each body's mass. The cooldown starts at the press.
import { circle, direction, inShape } from '../../attack/shape';
import { type Health, hitTarget, knockDistance } from '../../damage';
import { wayfarerBlowTaken } from '../../stats';
import { emit, type World } from '../../world';
import { type SkillsState, startCooldown } from './state';
import type { SkillTargets } from './targets';

/** Starts the wind-up this step: the cooldown, `skill_used` (its shape the ring as it stands now). */
export function startBurst(world: World, state: SkillsState): void {
  const w = world.wayfarer;
  const action = state.burst.action;
  // A wind-up of 0 strikes in this very step.
  state.windup = Math.max(action.windup, 0) + 1;
  startCooldown(state, 'burst', state.burst.cooldown);
  emit(world, 'skill_used', w.x, w.z, {
    amount: action.windup,
    ref: state.burst.id,
    shape: circle(w.x, w.z, action.radius),
  });
}

const scratch: Health = { health: 0 };

/** The burst's part of a step: the wind-up counts down and the ring strikes at its end. Returns the bodies hit. */
export function runBurst(world: World, state: SkillsState, targets: SkillTargets): number[] {
  if (state.windup === 0) return [];
  state.windup--;
  if (state.windup > 0) return [];
  const w = world.wayfarer;
  const action = state.burst.action;
  const shape = circle(w.x, w.z, action.radius);
  const hits: number[] = [];
  for (let i = 0; i < targets.count; i++) {
    if (!((targets.health[i] ?? 0) > 0)) continue;
    if (inShape(shape, targets.x[i] ?? 0, targets.z[i] ?? 0, targets.radius[i] ?? 0)) hits.push(i);
  }
  emit(world, 'swung', w.x, w.z, { subject: hits.length, amount: action.damage, ref: state.burst.id, shape });
  for (const i of hits) {
    const x = targets.x[i] ?? 0;
    const z = targets.z[i] ?? 0;
    scratch.health = targets.health[i] ?? 0;
    const armour = targets.armour?.[i];
    hitTarget(world, scratch, i, x, z, action.damage, {
      ref: state.burst.id,
      ...(armour === undefined ? {} : { armour }),
      taken: wayfarerBlowTaken(world, targets, i),
    });
    targets.health[i] = scratch.health;
    const shoveBy = knockDistance(action.knockback, targets.mass?.[i] ?? 0);
    if (shoveBy > 0 && scratch.health > 0 && targets.shove) {
      const { dx, dz } = direction(w.x, w.z, x, z);
      targets.shove(i, dx * shoveBy, dz * shoveBy);
    }
  }
  return hits;
}
