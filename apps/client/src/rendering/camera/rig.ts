// The follow camera's motion (ADR 0024): it eases toward the Wayfarer (leaning toward the colossus) and
// between frames, holds points it is shown beside the Wayfarer (the Mark's slam: card M2.C2; a boss, a siege's rocks)
// without letting the Wayfarer near the frame's edge where the thumbs are (card M5.C4), is carried along a recall's
// flight, and holds a colossus moment for up to 1.5 s when nothing warns at the Wayfarer. Reduced motion cuts between
// frames and moments instead of easing. Pure: `FollowCamera.tsx` applies its pose.
import type { Layout } from '../../app/screen-class';
import { aimPoint, distanceFor, FOV, type Frame, LAYOUT_FRAMING, PITCH, VIEW_DIRECTION } from './framing';

export interface Focus {
  wayfarer: { x: number; z: number };
  /** The colossus's body centre, when the map has one, and where it heads (the opening's: arrival.ts). */
  colossus?: { x: number; z: number; heading?: number };
  frame: Frame;
  /**
   * Places to hold in the view beside the Wayfarer (a slam's strike and the fists over it, as ground points): the aim
   * goes to the middle of them all and the frame pulls back to `boss` while there are any.
   */
  show?: readonly { x: number; z: number }[];
  /** An attack warns at the Wayfarer: no colossus moment starts, and one under way ends. */
  threatened?: boolean;
  /**
   * A recall's flight is drawn (game/session.ts): the aim is carried with the Wayfarer's motion, step for step, and
   * eases only the rest (the lean toward the colossus), so the view glides with the flight and lands with it.
   */
  glide?: boolean;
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
/**
 * While points are shown beside it, the Wayfarer is kept within these shares of the window from its centre: no lower
 * than `KEEP_LOW` (the stick and the skill buttons live under it), no higher than `KEEP_HIGH` (the HUD's top), no
 * further aside than `KEEP_SIDE`. The shown points give way first.
 */
export const KEEP_LOW = 0.2;
export const KEEP_HIGH = 0.3;
export const KEEP_SIDE = 0.3;

/** Screen-up and screen-right on the ground (world x, z), unit vectors (yaw 225°: up is +X +Z). */
const UP = { x: Math.SQRT1_2, z: Math.SQRT1_2 };
const RIGHT = { x: -Math.SQRT1_2, z: Math.SQRT1_2 };

/**
 * Moves `aim` (in place) back toward `base`, the Wayfarer's own aim, as far as the Wayfarer at `wayfarer` needs to
 * stay within the keep shares of a window of `aspect` seen from `distance` in `layout`.
 */
export function keepInView(
  aim: { x: number; z: number },
  wayfarer: { x: number; z: number },
  distance: number,
  layout: Layout,
  aspect: number,
): { x: number; z: number } {
  const area = LAYOUT_FRAMING[layout];
  const tall = 2 * distance * Math.tan((FOV * Math.PI) / 360);
  // The window's ground up the screen (foreshortened by the pitch) and across it, in m.
  const depth = tall / Math.sin(PITCH);
  const width = tall * aspect;
  const ox = aim.x - wayfarer.x;
  const oz = aim.z - wayfarer.z;
  // The Wayfarer sits `area.y` below the centre and `area.x` right of it; the aim moving up moves it down.
  const wantUp = ox * UP.x + oz * UP.z;
  const wantAcross = ox * RIGHT.x + oz * RIGHT.z;
  const up = Math.min((KEEP_LOW - area.y) * depth, Math.max(-(KEEP_HIGH + area.y) * depth, wantUp));
  const across = Math.min((KEEP_SIDE + area.x) * width, Math.max(-(KEEP_SIDE - area.x) * width, wantAcross));
  if (up === wantUp && across === wantAcross) return aim;
  aim.x = wayfarer.x + UP.x * up + RIGHT.x * across;
  aim.z = wayfarer.z + UP.z * up + RIGHT.z * across;
  return aim;
}

/**
 * The middle of the box round `first` and `more`, in the screen's own axes: the view looks across the world's, and the
 * middle of a box along those stood aside on the screen (a Mark's strike half out of an upright phone).
 */
export function middleOf(first: { x: number; z: number }, more: readonly { x: number; z: number }[]) {
  let [u0, u1, r0, r1] = [Infinity, -Infinity, Infinity, -Infinity];
  const take = (p: { x: number; z: number }) => {
    const u = p.x * UP.x + p.z * UP.z;
    const r = p.x * RIGHT.x + p.z * RIGHT.z;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    r0 = Math.min(r0, r);
    r1 = Math.max(r1, r);
  };
  take(first);
  for (const p of more) take(p);
  const [u, r] = [(u0 + u1) / 2, (r0 + r1) / 2];
  return { x: UP.x * u + RIGHT.x * r, z: UP.z * u + RIGHT.z * r };
}

const ease = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

export class CameraRig {
  private readonly cut: boolean;
  private aim: { x: number; z: number } | undefined;
  private distance = 0;
  private lastFrame: Frame | undefined;
  private readonly lastWayfarer = { x: 0, z: 0 };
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
    const showing = !this.moment && focus.show !== undefined && focus.show.length > 0;
    const frame: Frame = this.moment || showing ? 'boss' : focus.frame;
    const wantDistance = distanceFor(frame, layout, aspect);
    const want = this.moment
      ? this.moment.at
      : showing
        ? keepInView(
            middleOf(aimPoint(focus.wayfarer, focus.colossus), focus.show ?? []),
            focus.wayfarer,
            wantDistance,
            layout,
            aspect,
          )
        : aimPoint(focus.wayfarer, focus.colossus);

    if (!this.aim) {
      this.aim = { ...want };
      this.distance = wantDistance;
    } else {
      if (focus.glide && !this.moment) {
        this.aim.x += focus.wayfarer.x - this.lastWayfarer.x;
        this.aim.z += focus.wayfarer.z - this.lastWayfarer.z;
      }
      this.aim.x = ease(this.aim.x, want.x, FOLLOW_RATE, dt);
      this.aim.z = ease(this.aim.z, want.z, FOLLOW_RATE, dt);
      const frameCut = this.cut && frame !== this.lastFrame;
      this.distance = frameCut ? wantDistance : ease(this.distance, wantDistance, FRAME_RATE, dt);
    }
    this.lastFrame = frame;
    this.lastWayfarer.x = focus.wayfarer.x;
    this.lastWayfarer.z = focus.wayfarer.z;

    const { x, z } = this.aim;
    const d = this.distance;
    return {
      target: { x, y: 0, z },
      position: { x: x + VIEW_DIRECTION.x * d, y: VIEW_DIRECTION.y * d, z: z + VIEW_DIRECTION.z * d },
      distance: d,
    };
  }
}
