// The follow camera's motion (ADR 0024): it eases toward the Wayfarer (leaning toward the colossus) and
// between frames, and holds a colossus moment for up to 1.5 s when nothing warns at the Wayfarer. Reduced
// motion cuts between frames and moments instead of easing. Pure: `FollowCamera.tsx` applies its pose.
import type { Layout } from '../../app/screen-class';
import { aimPoint, distanceFor, type Frame, VIEW_DIRECTION } from './framing';

export interface Focus {
  wayfarer: { x: number; z: number };
  /** The colossus's body centre, when the map has one. */
  colossus?: { x: number; z: number };
  frame: Frame;
  /** An attack warns at the Wayfarer: no colossus moment starts, and one under way ends. */
  threatened?: boolean;
}

export interface CameraPose {
  target: { x: number; y: number; z: number };
  position: { x: number; y: number; z: number };
  distance: number;
}

/** How fast the view catches up, per second: the aim quickly, the frame's distance slowly. */
export const FOLLOW_RATE = 6;
export const FRAME_RATE = 2.5;
/** The longest a colossus moment holds, in s. */
export const MOMENT_MAX = 1.5;

const ease = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

export class CameraRig {
  private readonly cut: boolean;
  private aim: { x: number; z: number } | undefined;
  private distance = 0;
  private lastFrame: Frame | undefined;
  private moment: { at: { x: number; z: number }; left: number } | undefined;

  constructor(options: { reducedMotion?: boolean } = {}) {
    this.cut = options.reducedMotion === true;
  }

  /** Frames the colossus (at its body centre) for up to 1.5 s; refused while something warns at the Wayfarer. */
  startMoment(at: { x: number; z: number }, focus: Focus, seconds = MOMENT_MAX): boolean {
    if (focus.threatened) return false;
    this.moment = { at: { ...at }, left: Math.min(seconds, MOMENT_MAX) };
    if (this.cut) this.aim = undefined;
    return true;
  }

  get inMoment(): boolean {
    return this.moment !== undefined;
  }

  update(dt: number, focus: Focus, layout: Layout, aspect: number): CameraPose {
    if (this.moment && (focus.threatened || this.moment.left <= 0)) {
      this.moment = undefined;
      if (this.cut) this.aim = undefined;
    }
    if (this.moment) this.moment.left -= dt;
    const frame: Frame = this.moment ? 'boss' : focus.frame;
    const want = this.moment ? this.moment.at : aimPoint(focus.wayfarer, focus.colossus);
    const wantDistance = distanceFor(frame, layout, aspect);

    if (!this.aim) {
      this.aim = { ...want };
      this.distance = wantDistance;
    } else {
      this.aim.x = ease(this.aim.x, want.x, FOLLOW_RATE, dt);
      this.aim.z = ease(this.aim.z, want.z, FOLLOW_RATE, dt);
      const frameCut = this.cut && frame !== this.lastFrame;
      this.distance = frameCut ? wantDistance : ease(this.distance, wantDistance, FRAME_RATE, dt);
    }
    this.lastFrame = frame;

    const { x, z } = this.aim;
    const d = this.distance;
    return {
      target: { x, y: 0, z },
      position: { x: x + VIEW_DIRECTION.x * d, y: VIEW_DIRECTION.y * d, z: z + VIEW_DIRECTION.z * d },
      distance: d,
    };
  }
}
