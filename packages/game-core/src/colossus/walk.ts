// The colossus walks (docs/systems/colossus.md, ADR 0016): along its path at its walking speed, at its waiting speed
// while the Wayfarer is far or lost (`wake.ts`), easing between them; its feet follow the gait and each landing is a `footfall`.
// At the route's end it stops (`arrived`; the objective ends the map once the Wayfarer stands within the Wake). Its body
// scales the speed (`walkScale`: broken legs slow it, a stagger stops it at once) and each footfall strikes. A siege's
// obstacle ahead (`obstacle.ts`) brakes it to a stand on a footfall; while it works there it does not walk. A boss's
// arena (`arena.ts`) holds it the same way until the boss falls.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import type { Circle } from '../move/collide';
import { emit, type World } from '../world';
import { heldAtArena, standsAtArena } from './arena';
import { footfallStrike } from './combat/footfall';
import { walkScale } from './combat/state';
import { gaitOf, lastLanding, placeFeet } from './gait';
import { CRAWL, reachObstacle, SIEGE_WORKING, standsAtObstacle, stopAhead, workObstacle } from './obstacle';
import { type Pose, poseAt } from './path';
import { isFar, wakeBand } from './wake';

/** Steps to go from standing to walking speed, or back: the giant's weight. */
export const SPEED_EASE_STEPS = 60;

const pose: Pose = { x: 0, z: 0, heading: 0 };

export function walkColossus(world: World): void {
  const def = world.colossusDef;
  const c = world.colossus;
  if (c.arrived) return;
  if (world.siege.stage === SIEGE_WORKING) {
    c.speed = 0;
    workObstacle(world);
    return;
  }
  const path = world.colossusPath;
  const far = isFar(wakeBand(world));
  const scale = walkScale(world);
  const most = def.walkSpeed / SPEED_EASE_STEPS;
  const stop = stopAhead(world);
  let target = def.walkSpeed * (far ? def.wake.waitSpeed : 1) * scale;
  // Braking for a stand: the speed it can still shed at its ease over the way left (never below a crawl).
  if (stop < path.length && scale > 0)
    target = Math.min(target, Math.max(CRAWL, Math.sqrt(2 * most * STEPS_PER_SECOND * (stop - c.distance))));
  if (scale === 0) c.speed = 0;
  else c.speed = c.speed < target ? Math.min(target, c.speed + most) : Math.max(target, c.speed - most);

  const d0 = c.distance;
  const d1 = Math.min(stop, d0 + c.speed / STEPS_PER_SECOND);
  c.distance = d1;
  c.arrived = d1 >= path.length;
  if (c.arrived || heldAtArena(world)) c.speed = 0;
  reachObstacle(world);
  poseAt(path, d1, pose);
  c.x = pose.x;
  c.z = pose.z;
  c.heading = pose.heading;

  const gait = gaitOf(def);
  let wasAir = 0;
  c.feet.forEach((foot, i) => {
    if (foot.air) wasAir |= 1 << i;
  });
  placeFeet(path, def, d1, c.arrived || standsAtObstacle(world, d1) || standsAtArena(world, d1), c.feet);
  c.feet.forEach((foot, i) => {
    // Only a foot that was in the air lands (one set down at a stand does not land again as the walk goes on).
    const landed =
      (wasAir & (1 << i)) !== 0 && (lastLanding(gait, i, d1) > lastLanding(gait, i, d0) || !foot.air);
    if (!landed) return;
    emit(world, 'footfall', foot.x, foot.z, { subject: i });
    footfallStrike(world, foot);
  });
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
