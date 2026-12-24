// Small vector helpers for the kernel. Plain tuples keep meshes cheap to copy and hash.
import { dcos, dsin } from '@ww/shared';

export type Vec3 = [number, number, number];

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec3): number => Math.sqrt(dot(a, a));

export function normalize(a: Vec3): Vec3 {
  const l = length(a);
  return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0];
}

export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Rotation about +Y (yaw), then +X (pitch), then +Z (roll), in radians; deterministic math. */
export function rotate(p: Vec3, yaw = 0, pitch = 0, roll = 0): Vec3 {
  let [x, y, z] = p;
  if (roll) {
    const c = dcos(roll);
    const s = dsin(roll);
    [x, y] = [x * c - y * s, x * s + y * c];
  }
  if (pitch) {
    const c = dcos(pitch);
    const s = dsin(pitch);
    [y, z] = [y * c - z * s, y * s + z * c];
  }
  if (yaw) {
    const c = dcos(yaw);
    const s = dsin(yaw);
    [x, z] = [x * c + z * s, -x * s + z * c];
  }
  return [x, y, z];
}
