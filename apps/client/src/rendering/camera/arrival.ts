// The opening of a map (docs/systems/camera.md#the-arrival): the camera stands low before the colossus's face as the
// loading screen lifts, then swings round its shoulder and up to the play view. The walk that follows shows its back:
// this is where the player meets it. It hurries home the moment the Wayfarer moves or something warns. Pure:
// `FollowCamera.tsx` applies its pose over the rig's.
import type { CameraPose, Focus } from './rig';

/** How long the face is held, and the whole opening, in s. */
const HOLD = 0.8;
export const ARRIVAL_SECONDS = 3.4;
/** How much faster the rest of it runs once the player acts. */
const HURRY = 5;
/** How far the Wayfarer walks, in m, before that counts as acting. */
const ACTED = 0.25;
/** Before the face: how far aside of straight ahead (rad), how high it looks down (rad), how far off, and at what height. */
const ASIDE = 0.5;
const PITCH = 0.2;
const DISTANCE = 27;
const FACE = { ahead: 1.6, up: 6 };

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The shorter way round from `a` to `b`. */
const round = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Arrival {
  private age = 0;
  private from: { x: number; z: number } | undefined;
  private hurried = false;

  get done(): boolean {
    return this.age >= ARRIVAL_SECONDS;
  }

  /** The pose at this frame, on its way to `play` (the rig's); `aspect` the window's: a narrow one stands further off. */
  update(dt: number, focus: Focus, play: CameraPose, aspect: number): CameraPose {
    const giant = focus.colossus;
    if (!giant || this.done) {
      this.age = ARRIVAL_SECONDS;
      return play;
    }
    this.from ??= { ...focus.wayfarer };
    const walked = Math.hypot(focus.wayfarer.x - this.from.x, focus.wayfarer.z - this.from.z);
    if (focus.threatened || walked > ACTED) this.hurried = true;
    this.age += dt * (this.hurried ? HURRY : 1);
    const t = smooth(Math.min(1, Math.max(0, (this.age - HOLD) / (ARRIVAL_SECONDS - HOLD))));

    const heading = giant.heading ?? 0;
    const face = {
      x: giant.x + Math.sin(heading) * FACE.ahead,
      y: FACE.up,
      z: giant.z + Math.cos(heading) * FACE.ahead,
    };
    const [dx, dy, dz] = [
      play.position.x - play.target.x,
      play.position.y - play.target.y,
      play.position.z - play.target.z,
    ];
    const yaw = Math.atan2(dx, dz);
    const start = heading + ASIDE;
    const around = mix(start, round(start, yaw), t);
    const pitch = mix(PITCH, Math.asin(dy / play.distance), t);
    const far = DISTANCE * Math.max(1, 0.75 / aspect);
    const distance = mix(far, play.distance, t);
    const target = {
      x: mix(face.x, play.target.x, t),
      y: mix(face.y, play.target.y, t),
      z: mix(face.z, play.target.z, t),
    };
    return {
      target,
      position: {
        x: target.x + Math.sin(around) * Math.cos(pitch) * distance,
        y: target.y + Math.sin(pitch) * distance,
        z: target.z + Math.cos(around) * Math.cos(pitch) * distance,
      },
      distance,
    };
  }
}
