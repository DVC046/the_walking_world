// The movement system (docs/systems/simulation.md#movement): every body moves by its velocity, against the map's
// cells and round the colossus's standing feet (a foot that landed on a body pushes it out first). Now the Wayfarer;
// the Hollow join it with M1, in their table's order.
import { standingFeet } from '../colossus/walk';
import { floorSpeed, moveHollow } from '../hollow/move';
import type { World } from '../world';
import { type Circle, moveBody, overlapsCircle, pushOut } from './collide';

const clear: Circle[] = [];

export function moveBodies(world: World): void {
  const w = world.wayfarer;
  const r = world.wayfarerDef.radius;
  const feet = standingFeet(world);
  pushOut(world.map, w, r, feet);
  // A foot it is still under (pinned against a wall) is left out of the move, or the move would jump it out at once.
  clear.length = 0;
  for (const foot of feet) if (!overlapsCircle(w.x, w.z, r, foot)) clear.push(foot);
  // Drift slows it: the move takes its share of the velocity, which is whole again after.
  const share = floorSpeed(world, w.x, w.z, world.wayfarerDef.drift);
  w.vx *= share;
  w.vz *= share;
  moveBody(world.map, w, r, clear);
  if (share > 0 && share !== 1) {
    w.vx /= share;
    w.vz /= share;
  }
  moveHollow(world, feet);
}
