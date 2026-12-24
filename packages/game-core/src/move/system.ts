// The movement system (docs/systems/simulation.md#movement): every body moves by its velocity, against the map's
// cells. Now the Wayfarer; the Hollow join it with M1, in their table's order.
import type { World } from '../world';
import { moveBody } from './collide';

export function moveBodies(world: World): void {
  moveBody(world.map, world.wayfarer, world.wayfarerDef.radius);
}
