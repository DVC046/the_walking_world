// The Wayfarer's intent (docs/game/03-wayfarer.md#movement, docs/systems/simulation.md#movement): its velocity turns
// toward the stick's direction at the stick's strength, gaining at most `speed / accel` m/s a step (`accel` steps from
// rest to top speed, and as many back to rest without input); it faces the aim when one is given, else the way it
// moves. The movement system moves it afterwards.
import { datan2 } from '@ww/shared';
import { frameMove, type InputFrame } from '../input';
import { carrySpeed } from '../pickups/system';
import type { World } from '../world';

/** Below this speed (m/s) the facing keeps what it was: a body at rest or nearly so faces where it last went. */
const FACING_MIN_SPEED = 0.01;

export function steerWayfarer(world: World, frame: InputFrame): void {
  const def = world.wayfarerDef;
  const w = world.wayfarer;
  // Fallen, it lies where it fell until it is lifted (objective/system.ts).
  if (w.health <= 0) {
    w.vx = 0;
    w.vz = 0;
    return;
  }
  const move = frameMove(frame);
  // A carried relic slows it (docs/game/05-exploration.md#relics-carried-home).
  const speed = def.speed * carrySpeed(world);
  const tx = move.x * move.strength * speed;
  const tz = move.z * move.strength * speed;
  const ex = tx - w.vx;
  const ez = tz - w.vz;
  const e = Math.sqrt(ex * ex + ez * ez);
  const most = def.speed / def.accel;
  if (e <= most) {
    w.vx = tx;
    w.vz = tz;
  } else {
    w.vx += (ex / e) * most;
    w.vz += (ez / e) * most;
  }

  if (frame.ax !== 0 || frame.ay !== 0) w.facing = datan2(frame.ax, frame.ay);
  else if (w.vx * w.vx + w.vz * w.vz > FACING_MIN_SPEED * FACING_MIN_SPEED) w.facing = datan2(w.vx, w.vz);
}
