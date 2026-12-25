// The colossus's path (docs/systems/colossus.md#the-path): the route polyline with each bend rounded into an arc it
// walks at its turn rate, so its pose (place and heading) is a function of the distance walked alone. The gait plants
// feet at poses ahead of the body; a pure pose makes every foot land where it was going, on every machine.
import { datan2, dcos, dsin, type Vec2 } from '@ww/shared';
import type { Colossus } from '@ww/shared/schemas';

/** A place and a heading (radians from north, +z, towards east, +x). */
export interface Pose {
  x: number;
  z: number;
  heading: number;
}

interface Line {
  readonly kind: 'line';
  /** The distance along the path where the piece starts. */
  readonly start: number;
  readonly length: number;
  readonly x: number;
  readonly z: number;
  /** Its direction as a unit vector (exact, where the heading carries `datan2`'s error). */
  readonly ux: number;
  readonly uz: number;
  readonly heading: number;
}

interface Arc {
  readonly kind: 'arc';
  readonly start: number;
  readonly length: number;
  /** The circle's centre and radius; `turn` is +1 turning right (clockwise seen from above), −1 left. */
  readonly cx: number;
  readonly cz: number;
  readonly radius: number;
  readonly heading: number;
  readonly turn: 1 | -1;
}

export interface Path {
  readonly pieces: readonly (Line | Arc)[];
  /** The whole length, in m: a little shorter than the polyline's, by what the bends cut. */
  readonly length: number;
}

/** Bends sharper than this (radians) are walked as corners; nothing in a map is that straight by accident. */
const STRAIGHT = 1e-9;

/**
 * The path along `route`, each bend an arc of `radius` (the walking speed over the turn rate, in m). A bend whose arc
 * would need more than half of a segment beside it gets a tighter arc: the colossus turns faster there.
 */
export function buildPath(route: readonly Vec2[], radius: number): Path {
  const n = route.length;
  const lengths: number[] = [];
  const headings: number[] = [];
  const units: Vec2[] = [];
  for (let i = 1; i < n; i++) {
    const a = route[i - 1] as Vec2;
    const b = route[i] as Vec2;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.sqrt(dx * dx + dz * dz);
    lengths.push(length);
    headings.push(datan2(dx, dz));
    units.push(length > 0 ? { x: dx / length, z: dz / length } : { x: 0, z: 1 });
  }
  // Each inner point: where its arc leaves the segment before and joins the one after.
  const corners: { tangent: number; radius: number; turn: number }[] = [];
  for (let i = 1; i < n - 1; i++) {
    const h0 = headings[i - 1] as number;
    const h1 = headings[i] as number;
    const turn = datan2(dsin(h1 - h0), dcos(h1 - h0));
    const half = Math.abs(turn) / 2;
    if (half < STRAIGHT || (lengths[i - 1] as number) === 0 || (lengths[i] as number) === 0) {
      corners.push({ tangent: 0, radius: 0, turn: 0 });
      continue;
    }
    const tan = dsin(half) / dcos(half);
    const room = Math.min(lengths[i - 1] as number, lengths[i] as number) / 2;
    const tangent = Math.min(radius * tan, room);
    corners.push({ tangent, radius: tangent / tan, turn });
  }
  const pieces: (Line | Arc)[] = [];
  let at = 0;
  for (let s = 0; s < n - 1; s++) {
    const a = route[s] as Vec2;
    const heading = headings[s] as number;
    const u = units[s] as Vec2;
    const before = s > 0 ? (corners[s - 1]?.tangent ?? 0) : 0;
    const after = corners[s]?.tangent ?? 0;
    const length = (lengths[s] as number) - before - after;
    const x = a.x + u.x * before;
    const z = a.z + u.z * before;
    if (length > 0) {
      pieces.push({ kind: 'line', start: at, length, x, z, ux: u.x, uz: u.z, heading });
      at += length;
    }
    const corner = corners[s];
    if (corner && corner.tangent > 0) {
      const turn = corner.turn > 0 ? 1 : -1;
      // The arc starts where the line ends; its centre lies to the side it turns to.
      const ex = x + u.x * length;
      const ez = z + u.z * length;
      const arcLength = corner.radius * Math.abs(corner.turn);
      pieces.push({
        kind: 'arc',
        start: at,
        length: arcLength,
        cx: ex + turn * u.z * corner.radius,
        cz: ez - turn * u.x * corner.radius,
        radius: corner.radius,
        heading,
        turn,
      });
      at += arcLength;
    }
  }
  return { pieces, length: at };
}

/** A colossus's path along a route: it walks its bends on a circle of its walking speed over its turn rate. */
export function pathFor(route: readonly Vec2[], def: Pick<Colossus, 'walkSpeed' | 'turnRate'>): Path {
  return buildPath(route, def.walkSpeed / ((def.turnRate * Math.PI) / 180));
}

/**
 * The pose `distance` m along the path, into `out`. Before the start and past the end it goes on straight along the
 * first and last heading (where feet plant beyond the ends of the map).
 */
export function poseAt(path: Path, distance: number, out: Pose = { x: 0, z: 0, heading: 0 }): Pose {
  const { pieces } = path;
  let piece = pieces[0];
  if (!piece) throw new RangeError('poseAt: an empty path');
  if (distance > piece.start + piece.length) {
    // Pieces are few (a map has a handful of bends): a scan from the end finds the one that holds the distance.
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i] as Line | Arc;
      if (distance >= p.start) {
        piece = p;
        break;
      }
    }
  }
  const s = distance - piece.start;
  if (piece.kind === 'arc' && s <= piece.length) {
    const heading = piece.heading + (piece.turn * s) / piece.radius;
    out.x = piece.cx - piece.turn * dcos(heading) * piece.radius;
    out.z = piece.cz + piece.turn * dsin(heading) * piece.radius;
    out.heading = heading;
    return out;
  }
  if (piece.kind === 'arc') {
    // Past the end of a path that ends in an arc (never on a map: its route ends straight at the north edge).
    const heading = piece.heading + (piece.turn * piece.length) / piece.radius;
    const over = s - piece.length;
    out.x = piece.cx - piece.turn * dcos(heading) * piece.radius + dsin(heading) * over;
    out.z = piece.cz + piece.turn * dsin(heading) * piece.radius + dcos(heading) * over;
    out.heading = heading;
    return out;
  }
  out.x = piece.x + piece.ux * s;
  out.z = piece.z + piece.uz * s;
  out.heading = piece.heading;
  return out;
}

/** A point in a body's frame (x right, z front) placed at a pose, into `out`. */
export function placeAt(pose: Pose, x: number, z: number, out: Vec2): Vec2 {
  const sin = dsin(pose.heading);
  const cos = dcos(pose.heading);
  out.x = pose.x + cos * x + sin * z;
  out.z = pose.z - sin * x + cos * z;
  return out;
}

/** How far a point lies from the route polyline, in m (the tests' measure of staying on the route; the Wake's later). */
export function distanceToRoute(route: readonly Vec2[], x: number, z: number): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1] as Vec2;
    const b = route[i] as Vec2;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len2 = ex * ex + ez * ez;
    const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / len2)) : 0;
    const dx = x - a.x - ex * t;
    const dz = z - a.z - ez * t;
    best = Math.min(best, Math.sqrt(dx * dx + dz * dz));
  }
  return best;
}
