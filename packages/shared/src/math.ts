// Deterministic math for generation and simulation rules (golden rule 4). Engines may round
// `Math.sin`, `Math.pow` and `**` differently; + − × ÷ and `Math.sqrt` are exactly rounded
// everywhere. Use these helpers in anything that must hash the same on client and server.

export const PI = Math.PI;
export const TAU = 2 * Math.PI;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Rounds to a multiple of `step` (placements are quantized before they are hashed). */
export function quantize(value: number, step: number): number {
  const q = Math.round(value / step) * step;
  return q === 0 ? 0 : q; // no negative zero in hashes
}

/** Integer power by repeated multiplication (no `**`). */
export function ipow(base: number, exponent: number): number {
  let result = 1;
  for (let i = 0; i < exponent; i++) result *= base;
  return result;
}

/** Wraps an angle to (−π, π]. */
export function wrapAngle(angle: number): number {
  let a = angle % TAU;
  if (a <= -PI) a += TAU;
  else if (a > PI) a -= TAU;
  return a;
}

// Sine on [−π/2, π/2] by an odd polynomial (max error ≈ 1e-7), extended by symmetry.
function sinCore(x: number): number {
  const x2 = x * x;
  return (
    x * (1 + x2 * (-1 / 6 + x2 * (1 / 120 + x2 * (-1 / 5040 + x2 * (1 / 362880 + x2 * (-1 / 39916800))))))
  );
}

/** Deterministic sine. */
export function dsin(angle: number): number {
  let a = wrapAngle(angle);
  if (a > PI / 2) a = PI - a;
  else if (a < -PI / 2) a = -PI - a;
  return sinCore(a);
}

/** Deterministic cosine. */
export function dcos(angle: number): number {
  return dsin(angle + PI / 2);
}

/** Deterministic atan2 (max error ≈ 1e-5 rad). */
export function datan2(y: number, x: number): number {
  if (x === 0 && y === 0) return 0;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const swap = ay > ax;
  const t = swap ? ax / ay : ay / ax;
  const t2 = t * t;
  // atan on [0, 1] (Abramowitz and Stegun 4.4.49, max error 1e-5).
  let r = t * (0.999866 + t2 * (-0.3302995 + t2 * (0.180141 + t2 * (-0.085133 + t2 * 0.0208351))));
  if (swap) r = PI / 2 - r;
  if (x < 0) r = PI - r;
  return y < 0 ? -r : r;
}

export interface Vec2 {
  x: number;
  z: number;
}

export function distance2d(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}
