// The shapes an attack shows and strikes (docs/systems/combat.md#shapes): a circle, a ring, a line and a cone, in
// world m, fixed when the warning starts. A body is struck when its centre is inside (the Wayfarer: stepping out of
// the marking is always enough); `pad` widens the test by a body's radius where a part of it is enough (the colossus).

import { dcos, dsin } from '@ww/shared';
import { BIG_AREA, MIN_BIG_WARNING_STEPS, MIN_WARNING_STEPS } from '@ww/shared/schemas';

export type Shape =
  /** A disc of `radius` round (x, z). */
  | { readonly kind: 'circle'; readonly x: number; readonly z: number; readonly radius: number }
  /** A band between `inner` and `radius` round (x, z). */
  | {
      readonly kind: 'ring';
      readonly x: number;
      readonly z: number;
      readonly inner: number;
      readonly radius: number;
    }
  /** A strip from (x, z) along the unit direction (dx, dz): `length` long, `width` wide. */
  | {
      readonly kind: 'line';
      readonly x: number;
      readonly z: number;
      readonly dx: number;
      readonly dz: number;
      readonly length: number;
      readonly width: number;
    }
  /**
   * A slice of a disc from its apex (x, z) round the unit direction (dx, dz): `radius` long, `angle` degrees wide;
   * `cos` and `sin` are those of half the angle, kept so the test needs no trigonometry.
   */
  | {
      readonly kind: 'cone';
      readonly x: number;
      readonly z: number;
      readonly dx: number;
      readonly dz: number;
      readonly radius: number;
      readonly angle: number;
      readonly cos: number;
      readonly sin: number;
    };

export type ShapeKind = Shape['kind'];

/** The unit direction from (x, z) to (tx, tz); north (+z) when they are one place. */
export function direction(x: number, z: number, tx: number, tz: number): { dx: number; dz: number } {
  const ex = tx - x;
  const ez = tz - z;
  const d = Math.sqrt(ex * ex + ez * ez);
  return d > 1e-9 ? { dx: ex / d, dz: ez / d } : { dx: 0, dz: 1 };
}

export function circle(x: number, z: number, radius: number): Shape {
  return { kind: 'circle', x, z, radius };
}

export function ring(x: number, z: number, inner: number, radius: number): Shape {
  return { kind: 'ring', x, z, inner: Math.min(inner, radius), radius };
}

/** A line from (x, z) toward (tx, tz). */
export function line(x: number, z: number, tx: number, tz: number, length: number, width: number): Shape {
  const { dx, dz } = direction(x, z, tx, tz);
  return { kind: 'line', x, z, dx, dz, length, width };
}

/** A cone from (x, z) toward (tx, tz), `angle` degrees wide (at most 360). */
export function cone(x: number, z: number, tx: number, tz: number, radius: number, angle: number): Shape {
  const { dx, dz } = direction(x, z, tx, tz);
  const a = Math.min(Math.max(angle, 0), 360);
  const half = (a * Math.PI) / 360;
  return { kind: 'cone', x, z, dx, dz, radius, angle: a, cos: dcos(half), sin: dsin(half) };
}

/** How far the shape reaches across from its centre line: a radius, or half a line's width. */
export function shapeReach(shape: Shape): number {
  return shape.kind === 'line' ? shape.width / 2 : shape.radius;
}

/** A big area (wider than `BIG_AREA` m) needs the longer warning (docs/game/07-fairness.md#the-floors). */
export function isBig(shape: Shape): boolean {
  return shapeReach(shape) > BIG_AREA;
}

/** The least warning before this shape may hurt the Wayfarer, in steps. */
export function minWarning(shape: Shape): number {
  return isBig(shape) ? MIN_BIG_WARNING_STEPS : MIN_WARNING_STEPS;
}

/** Distance squared from (px, pz) to the segment from the origin to (ex, ez). */
function segmentDist2(px: number, pz: number, ex: number, ez: number): number {
  const len2 = ex * ex + ez * ez;
  const t = len2 > 0 ? Math.min(Math.max((px * ex + pz * ez) / len2, 0), 1) : 0;
  const qx = px - ex * t;
  const qz = pz - ez * t;
  return qx * qx + qz * qz;
}

/** Whether (x, z) is inside the shape, or within `pad` m of it. Touching the edge is inside. */
export function inShape(shape: Shape, x: number, z: number, pad = 0): boolean {
  const px = x - shape.x;
  const pz = z - shape.z;
  const d2 = px * px + pz * pz;
  switch (shape.kind) {
    case 'circle': {
      const r = shape.radius + pad;
      return d2 <= r * r;
    }
    case 'ring': {
      const outer = shape.radius + pad;
      const inner = Math.max(shape.inner - pad, 0);
      return d2 <= outer * outer && d2 >= inner * inner;
    }
    case 'line': {
      const along = px * shape.dx + pz * shape.dz;
      const across = px * shape.dz - pz * shape.dx;
      return along >= -pad && along <= shape.length + pad && Math.abs(across) <= shape.width / 2 + pad;
    }
    case 'cone': {
      const r = shape.radius + pad;
      if (d2 > r * r) return false;
      if (shape.angle >= 360) return true;
      // Inside the angle: along ≥ cos(half) · distance, squared on each side's sign.
      const along = px * shape.dx + pz * shape.dz;
      const c2d2 = shape.cos * shape.cos * d2;
      const within =
        along >= 0 ? shape.cos <= 0 || along * along >= c2d2 : shape.cos < 0 && along * along <= c2d2;
      if (within) return true;
      if (pad <= 0) return false;
      // Near one of its two straight edges (the direction turned by ± half the angle).
      const lx = shape.dx * shape.cos - shape.dz * shape.sin;
      const lz = shape.dz * shape.cos + shape.dx * shape.sin;
      const rx = shape.dx * shape.cos + shape.dz * shape.sin;
      const rz = shape.dz * shape.cos - shape.dx * shape.sin;
      const pad2 = pad * pad;
      return (
        segmentDist2(px, pz, lx * shape.radius, lz * shape.radius) <= pad2 ||
        segmentDist2(px, pz, rx * shape.radius, rz * shape.radius) <= pad2
      );
    }
  }
}
