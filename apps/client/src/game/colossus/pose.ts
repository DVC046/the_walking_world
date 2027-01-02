// The colossus's limbs aimed at the simulation's feet (card M0.C4): pure numbers, no three. A planted foot
// stands where the simulation stands it, so the feet never slide; a foot in the air travels from where it left
// the ground to where it will land, lifted at mid-swing. Each limb is rigid: its joint rises or sinks a little so
// the limb's end reaches its foot exactly.
import { COLOSSUS_MOTION } from './tuning';

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** A point on the ground in the body's frame: the body at (`x`, `z`) turned `heading` (from +z toward +x). */
export function toBody(
  wx: number,
  wz: number,
  body: { x: number; z: number; heading: number },
  out: { x: number; z: number },
): { x: number; z: number } {
  const dx = wx - body.x;
  const dz = wz - body.z;
  const c = Math.cos(body.heading);
  const s = Math.sin(body.heading);
  out.x = dx * c - dz * s;
  out.z = dx * s + dz * c;
  return out;
}

/** The shortest turn that takes the unit vector `a` onto the unit vector `b`. */
export function turnBetween(a: V3, b: V3, out: Quat): Quat {
  const d = a.x * b.x + a.y * b.y + a.z * b.z;
  if (d < -0.999999) {
    // Opposite: half a turn about any axis square to a.
    const ax = Math.abs(a.x) < 0.9 ? { x: 0, y: -a.z, z: a.y } : { x: a.z, y: 0, z: -a.x };
    const l = Math.hypot(ax.x, ax.y, ax.z);
    out.x = ax.x / l;
    out.y = ax.y / l;
    out.z = ax.z / l;
    out.w = 0;
    return out;
  }
  const x = a.y * b.z - a.z * b.y;
  const y = a.z * b.x - a.x * b.z;
  const z = a.x * b.y - a.y * b.x;
  const w = 1 + d;
  const l = Math.hypot(x, y, z, w);
  out.x = x / l;
  out.y = y / l;
  out.z = z / l;
  out.w = w / l;
  return out;
}

/**
 * A rigid limb aimed at `target` (the body's frame): `pivot` is its joint at rest, `foot` its end from the joint
 * at rest. The joint moves only up or down, to where the limb's length reaches the target; the turn takes the rest
 * limb onto the line from the joint to the target.
 */
export function aimLimb(
  pivot: V3,
  foot: V3,
  target: V3,
  out: { position: V3; quaternion: Quat },
): { position: V3; quaternion: Quat } {
  const length = Math.hypot(foot.x, foot.y, foot.z);
  const hx = target.x - pivot.x;
  const hz = target.z - pivot.z;
  const h = Math.min(Math.hypot(hx, hz), length);
  const y = target.y + Math.sqrt(length * length - h * h);
  out.position.x = pivot.x;
  out.position.y = y;
  out.position.z = pivot.z;
  const to = { x: hx / length, y: (target.y - y) / length, z: hz / length };
  const tl = Math.hypot(to.x, to.y, to.z) || 1;
  to.x /= tl;
  to.y /= tl;
  to.z /= tl;
  turnBetween({ x: foot.x / length, y: foot.y / length, z: foot.z / length }, to, out.quaternion);
  return out;
}

const smooth = (s: number) => s * s * (3 - 2 * s);

/**
 * Where a foot is drawn, in the world: standing where it stands; in the air (`swing` 0 → 1) on its way from
 * where it left the ground to where it lands, eased, lifted by `lift` m at mid-swing.
 */
export function footAt(
  foot: { x: number; z: number; tx: number; tz: number },
  swing: number | null,
  lift: number,
  out: V3,
): V3 {
  if (swing === null) {
    out.x = foot.x;
    out.y = 0;
    out.z = foot.z;
    return out;
  }
  const s = Math.min(1, Math.max(0, swing));
  const k = smooth(s);
  out.x = foot.x + (foot.tx - foot.x) * k;
  out.z = foot.z + (foot.tz - foot.z) * k;
  out.y = lift * Math.sin(Math.PI * s);
  return out;
}

/** Turns `v` by the unit quaternion `q`. */
export function rotateBy(q: Quat, v: V3): V3 {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

/** Whether the segment from `a` to `b` crosses the box from `min` to `max` (all in one frame). */
export function segmentHitsBox(a: V3, b: V3, min: V3, max: V3): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const k of ['x', 'y', 'z'] as const) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-12) {
      if (a[k] < min[k] || a[k] > max[k]) return false;
      continue;
    }
    let near = (min[k] - a[k]) / d;
    let far = (max[k] - a[k]) / d;
    if (near > far) [near, far] = [far, near];
    t0 = Math.max(t0, near);
    t1 = Math.min(t1, far);
    if (t0 > t1) return false;
  }
  return true;
}

const turned = { yaw: 0, pitch: 0 };

/** How the head turns to look at a place on the ground (rad, in the body's frame), as far as a neck of stone goes. */
export function gazeAt(
  body: { x: number; z: number; heading: number },
  at: { x: number; z: number },
): { yaw: number; pitch: number } {
  const { yaw, pitch } = COLOSSUS_MOTION.gaze;
  const [dx, dz] = [at.x - body.x, at.z - body.z];
  const aside = Math.atan2(dx, dz) - body.heading;
  const rel = Math.atan2(Math.sin(aside), Math.cos(aside));
  turned.yaw = Math.max(-yaw, Math.min(yaw, rel));
  turned.pitch = pitch * Math.max(0, 1 - Math.hypot(dx, dz) / 20);
  return turned;
}
