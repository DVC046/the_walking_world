// The path (card M0.A4): the route with its bends rounded at the turn rate; continuous, never longer than the route,
// never far from it, turning no faster than its circle allows.
import { datan2, dcos, dsin, type Vec2 } from '@ww/shared';
import { describe, expect, it } from 'vitest';
import { buildPath, distanceToRoute as offRoute, type Path, placeAt, poseAt } from './path';

function polylineLength(route: readonly Vec2[]): number {
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1] as Vec2;
    const b = route[i] as Vec2;
    total += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return total;
}

/** The turn between two headings, in (−π, π]. */
function turnBetween(a: number, b: number): number {
  return datan2(dsin(b - a), dcos(b - a));
}

/** Walks the path in small steps: no jump, no turn sharper than the circle, never far from the route. */
function walk(path: Path, route: readonly Vec2[], radius: number, step = 0.01): { off: number } {
  let prev = poseAt(path, 0);
  let off = 0;
  for (let d = step; d <= path.length + 1e-9; d += step) {
    const p = poseAt(path, d);
    const moved = Math.hypot(p.x - prev.x, p.z - prev.z);
    expect(moved).toBeLessThanOrEqual(step + 1e-4);
    expect(moved).toBeGreaterThan(step * 0.99);
    expect(Math.abs(turnBetween(prev.heading, p.heading))).toBeLessThanOrEqual(step / radius + 1e-4);
    off = Math.max(off, offRoute(route, p.x, p.z));
    prev = p;
  }
  return { off };
}

describe('the path', () => {
  it('is the route itself where the route is straight, and goes on straight past its ends', () => {
    const route = [
      { x: 2, z: 0 },
      { x: 5, z: 4 },
    ];
    const path = buildPath(route, 5);
    expect(path.length).toBe(5);
    const mid = poseAt(path, 2.5);
    expect(mid.x).toBeCloseTo(3.5, 4);
    expect(mid.z).toBeCloseTo(2, 4);
    expect(mid.heading).toBeCloseTo(Math.atan2(3, 4), 4);
    expect(poseAt(path, -5).z).toBeCloseTo(-4, 4);
    expect(poseAt(path, 10).x).toBeCloseTo(8, 4);
  });

  it('rounds a bend into an arc of the radius: continuous, shorter, as near the corner as the arc allows', () => {
    const route = [
      { x: 0, z: 0 },
      { x: 0, z: 20 },
      { x: 20, z: 40 },
      { x: 20, z: 60 },
    ];
    const radius = 5.73;
    const path = buildPath(route, radius);
    expect(path.pieces.map((p) => p.kind)).toEqual(['line', 'arc', 'line', 'arc', 'line']);
    expect(path.length).toBeLessThan(polylineLength(route));
    const { off } = walk(path, route, radius);
    // An arc of radius R round a 45° bend passes R (1 − cos 22.5°) inside the two segments at most.
    expect(off).toBeCloseTo(radius * (1 - Math.cos(Math.PI / 8)), 2);
    const end = poseAt(path, path.length);
    expect(end.x).toBeCloseTo(20, 4);
    expect(end.z).toBeCloseTo(60, 4);
    expect(end.heading).toBeCloseTo(0, 4);
  });

  it('turns tighter where a segment is too short for the arc, and still meets every segment', () => {
    const route = [
      { x: 0, z: 0 },
      { x: 0, z: 10 },
      { x: 3, z: 10 },
      { x: 3, z: 20 },
    ];
    const path = buildPath(route, 6);
    const arcs = path.pieces.filter((p) => p.kind === 'arc');
    expect(arcs).toHaveLength(2);
    for (const arc of arcs) if (arc.kind === 'arc') expect(arc.radius).toBeCloseTo(1.5, 4);
    walk(path, route, 1.5);
    expect(poseAt(path, path.length).x).toBeCloseTo(3, 4);
  });
});

describe('placeAt', () => {
  it('puts a point of the body (x right, z front) at the pose', () => {
    const east = { x: 10, z: 10, heading: Math.PI / 2 };
    const front = placeAt(east, 0, 3, { x: 0, z: 0 });
    expect(front.x).toBeCloseTo(13, 4);
    expect(front.z).toBeCloseTo(10, 4);
    const right = placeAt(east, 2, 0, { x: 0, z: 0 });
    expect(right.x).toBeCloseTo(10, 4);
    expect(right.z).toBeCloseTo(8, 4);
  });
});
