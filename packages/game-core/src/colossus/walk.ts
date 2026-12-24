// The colossus walks (docs/systems/colossus.md, ADR 0016): along its path at its walking speed, at its waiting speed
// while the Wayfarer is beyond `far`, easing between them; its feet follow the gait and each landing is a `footfall`.
// At the route's end it stops, and the map ends (`map_ended`) once the Wayfarer stands within the Wake. Its body
// scales the speed (`walkScale`: broken legs slow it, a stagger stops it at once) and each footfall strikes.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import type { Circle } from '../move/collide';
import { emit, type World } from '../world';
import { footfallStrike } from './combat/footfall';
import { walkScale } from './combat/state';
import { gaitOf, lastLanding, placeFeet } from './gait';
import { type Pose, poseAt } from './path';

/** Steps to go from standing to walking speed, or back: the giant's weight. */
export const SPEED_EASE_STEPS = 60;

const pose: Pose = { x: 0, z: 0, heading: 0 };

export function walkColossus(world: World): void {
  const def = world.colossusDef;
  const c = world.colossus;
  const w = world.wayfarer;
  const dx = w.x - c.x;
  const dz = w.z - c.z;
  const apart2 = dx * dx + dz * dz;

  if (!c.arrived) {
    const path = world.colossusPath;
    const far = apart2 > def.wake.far * def.wake.far;
    const scale = walkScale(world);
    const target = def.walkSpeed * (far ? def.wake.waitSpeed : 1) * scale;
    const most = def.walkSpeed / SPEED_EASE_STEPS;
    if (scale === 0) c.speed = 0;
    else c.speed = c.speed < target ? Math.min(target, c.speed + most) : Math.max(target, c.speed - most);

    const d0 = c.distance;
    const d1 = Math.min(path.length, d0 + c.speed / STEPS_PER_SECOND);
    c.distance = d1;
    c.arrived = d1 >= path.length;
    if (c.arrived) c.speed = 0;
    poseAt(path, d1, pose);
    c.x = pose.x;
    c.z = pose.z;
    c.heading = pose.heading;

    const gait = gaitOf(def);
    let wasAir = 0;
    c.feet.forEach((foot, i) => {
      if (foot.air) wasAir |= 1 << i;
    });
    placeFeet(path, def, d1, c.arrived, c.feet);
    c.feet.forEach((foot, i) => {
      const landed =
        lastLanding(gait, i, d1) > lastLanding(gait, i, d0) || ((wasAir & (1 << i)) !== 0 && !foot.air);
      if (!landed) return;
      emit(world, 'footfall', foot.x, foot.z, { subject: i });
      footfallStrike(world, foot);
    });
  }

  if (c.arrived && !world.ended && apart2 <= def.wake.radius * def.wake.radius) {
    world.ended = true;
    emit(world, 'map_ended', c.x, c.z);
  }
}

const standing: Circle[] = [];

/** The feet on the ground, as circles a body slides round (the movement system's obstacles; one array, reused). */
export function standingFeet(world: World): readonly Circle[] {
  const defs = world.colossusDef.feet;
  standing.length = 0;
  world.colossus.feet.forEach((foot, i) => {
    const def = defs[i];
    if (def && !foot.air) standing.push({ x: foot.x, z: foot.z, radius: def.radius });
  });
  return standing;
}
