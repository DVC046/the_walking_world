// The primitives (docs/systems/assets.md#the-kernel): closed polygon meshes, faces outward and
// counter-clockwise, welded. Angles use the deterministic math, so builds are byte-stable. Defaults are
// low poly on purpose (8 around a cylinder): flat facets that read at the game's distance (ADR 0005).
// Ported from underkeep's kit.
import { dcos, dsin, TAU } from '@ww/shared';
import { PolyMesh } from './poly';
import { add, cross, dot, scale, sub, type Vec3 } from './vec';

/** A point of an outline or a profile. */
export type Point2 = [number, number];

/** Signed area of a 2D polygon (positive = counter-clockwise in its own axes). */
export function polygonArea(points: readonly Point2[]): number {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i] as Point2;
    const q = points[(i + 1) % points.length] as Point2;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Ear-clipping triangulation of a simple polygon of positive area; indices into `points`. */
export function earClip(points: readonly Point2[]): [number, number, number][] {
  const idx = points.map((_, i) => i);
  const tris: [number, number, number][] = [];
  const at = (i: number) => points[i] as Point2;
  const convex = (a: Point2, b: Point2, c: Point2) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-12;
  const inside = (p: Point2, a: Point2, b: Point2, c: Point2) => {
    const d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
    const d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1]);
    const d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1]);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  let guard = 0;
  while (idx.length > 3 && guard++ < 10_000) {
    let clipped = false;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length] as number;
      const i1 = idx[k] as number;
      const i2 = idx[(k + 1) % idx.length] as number;
      if (!convex(at(i0), at(i1), at(i2))) continue;
      if (idx.some((j) => j !== i0 && j !== i1 && j !== i2 && inside(at(j), at(i0), at(i1), at(i2))))
        continue;
      tris.push([i0, i1, i2]);
      idx.splice(k, 1);
      clipped = true;
      break;
    }
    if (!clipped) break; // a degenerate outline: stop rather than loop
  }
  if (idx.length === 3) tris.push([idx[0] as number, idx[1] as number, idx[2] as number]);
  return tris;
}

/** A box centred on the origin. */
export function box(size: Vec3): PolyMesh {
  const [x, y, z] = scale(size, 0.5);
  return new PolyMesh(
    [
      [-x, -y, -z],
      [x, -y, -z],
      [x, y, -z],
      [-x, y, -z],
      [-x, -y, z],
      [x, -y, z],
      [x, y, z],
      [-x, y, z],
    ],
    [
      [0, 3, 2, 1], // −Z
      [4, 5, 6, 7], // +Z
      [0, 4, 7, 3], // −X
      [1, 2, 6, 5], // +X
      [0, 1, 5, 4], // −Y
      [3, 7, 6, 2], // +Y
    ],
  );
}

/** The 26 directions of a cube's faces, edges and corners: a bevelled box's face normals. */
const BEVEL_DIRECTIONS: Vec3[] = [-1, 0, 1]
  .flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Vec3 => [x, y, z])))
  .filter((d) => d[0] !== 0 || d[1] !== 0 || d[2] !== 0);

/** Orders points that lie on one plane counter-clockwise seen from the side `normal` points to. */
function aroundNormal(positions: readonly Vec3[], on: number[], normal: Vec3): number[] {
  const c = scale(
    on.reduce<Vec3>((s, i) => add(s, positions[i] as Vec3), [0, 0, 0]),
    1 / on.length,
  );
  const u = sub(positions[on[0] as number] as Vec3, c);
  const w = cross(normal, u);
  const polar = (i: number): [number, number] => {
    const d = sub(positions[i] as Vec3, c);
    return [dot(d, u), dot(d, w)];
  };
  // The upper half-plane first, then by the sign of the cross product: no trigonometry, no ties.
  const half = ([x, y]: [number, number]) => (y > 1e-12 || (Math.abs(y) <= 1e-12 && x > 0) ? 0 : 1);
  return on.slice().sort((a, b) => {
    const pa = polar(a);
    const pb = polar(b);
    return half(pa) - half(pb) || pb[0] * pa[1] - pa[0] * pb[1];
  });
}

/**
 * A box centred on the origin with every edge chamfered by `bevel`: flat faces, a 45° bevel along each
 * edge that catches the light, a small triangle at each corner (26 faces, 44 triangles). The kit's main
 * block: stones, slabs, plinths, crates.
 */
export function bevelBox(size: Vec3, bevel: number): PolyMesh {
  const half = scale(size, 0.5);
  const r = Math.max(0, Math.min(bevel, half[0], half[1], half[2]));
  if (r === 0) return box(size);
  const inner: Vec3 = [half[0] - r, half[1] - r, half[2] - r];
  // Each corner of the inner box carries three points, one pushed out to the surface along each axis.
  // Welding merges the ones that meet when the bevel takes a whole half-size.
  const points: Vec3[] = [];
  for (const corner of BEVEL_DIRECTIONS) {
    if (corner.includes(0)) continue;
    for (let k = 0; k < 3; k++) {
      const p: Vec3 = [corner[0] * inner[0], corner[1] * inner[1], corner[2] * inner[2]];
      p[k] = (corner[k] as number) * (half[k] as number);
      points.push(p);
    }
  }
  const mesh = new PolyMesh(points).weld(1e-9);
  // Every face is the plane supporting the solid in one of the 26 directions.
  for (const d of BEVEL_DIRECTIONS) {
    const reach = mesh.positions.map((p) => dot(p, d));
    const most = Math.max(...reach);
    const on = reach.flatMap((v, i) => (v > most - 1e-9 ? [i] : []));
    if (on.length >= 3) mesh.faces.push(aroundNormal(mesh.positions, on, d));
  }
  return mesh;
}

/** A slab lying on y = 0 with chamfered edges (floor tiles, plates, steps, lids). */
export function plate(width: number, depth: number, thickness: number, bevel = 0.02): PolyMesh {
  return bevelBox([width, thickness, depth], Math.min(bevel, thickness / 2)).translate([0, thickness / 2, 0]);
}

/**
 * An outline of [x, z] points (seen from above) raised along +Y from y = 0 to `height`: any flat
 * shape with walls (a cut-corner plate, an arrow, a star). Either winding; concave outlines work.
 */
export function prism(outline: readonly Point2[], height: number): PolyMesh {
  if (outline.length < 3) throw new Error('a prism needs an outline of at least 3 points');
  // Positive area in (x, z) runs clockwise seen from above: the bottom face's own order.
  const ring = polygonArea(outline) >= 0 ? outline.slice() : outline.slice().reverse();
  const n = ring.length;
  const mesh = new PolyMesh([
    ...ring.map(([x, z]) => [x, 0, z] as Vec3),
    ...ring.map(([x, z]) => [x, height, z] as Vec3),
  ]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    mesh.faces.push([i, n + i, n + j, j]);
  }
  for (const [a, b, c] of earClip(ring)) {
    mesh.faces.push([a, b, c]); // bottom (−Y)
    mesh.faces.push([n + c, n + b, n + a]); // top (+Y)
  }
  return mesh;
}

export interface LatheOptions {
  /** Around the axis (default 8: low poly). */
  segments?: number;
  /** Close an end whose radius is not 0 (default true). */
  caps?: boolean;
}

/** Turns a profile of [radius, height] points, bottom to top, around +Y: bowls, posts, urns. */
export function lathe(profile: readonly Point2[], options: LatheOptions = {}): PolyMesh {
  if (profile.length < 2) throw new Error('a lathe needs a profile of at least 2 points');
  const segments = options.segments ?? 8;
  const caps = options.caps ?? true;
  const mesh = new PolyMesh();
  for (const [r, y] of profile) {
    for (let i = 0; i < segments; i++) {
      const a = (TAU * i) / segments;
      mesh.positions.push([r * dsin(a), y, r * dcos(a)]);
    }
  }
  for (let j = 0; j + 1 < profile.length; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * segments + i;
      const b = j * segments + ((i + 1) % segments);
      mesh.faces.push([a, b, b + segments, a + segments]);
    }
  }
  const ring = (j: number) => Array.from({ length: segments }, (_, i) => j * segments + i);
  if (caps && (profile[0] as Point2)[0] > 0) mesh.faces.push(ring(0).reverse());
  if (caps && (profile[profile.length - 1] as Point2)[0] > 0) mesh.faces.push(ring(profile.length - 1));
  return mesh.weld(1e-9);
}

/**
 * A cylinder or frustum standing on y = 0, axis +Y; a radius of 0 at the top makes a cone. With 4 to
 * 6 segments it is a regular prism (a post, a hex pillar).
 */
export function cylinder(radiusBottom: number, radiusTop: number, height: number, segments = 8): PolyMesh {
  return lathe(
    [
      [radiusBottom, 0],
      [radiusTop, height],
    ],
    { segments },
  );
}

/** A cone standing on y = 0 (spikes, roofs, a Hollow's horn). */
export function cone(radius: number, height: number, segments = 8): PolyMesh {
  return cylinder(radius, 0, height, segments);
}

export interface DomeOptions {
  /** Default: the radius (a half sphere). */
  height?: number;
  /** Around the axis (default 8). */
  segments?: number;
  /** Bands from the rim to the top (default 3). */
  rings?: number;
}

/** A dome on a flat base at y = 0: helmets, caps of mushrooms, a crystal's knob. */
export function dome(radius: number, options: DomeOptions = {}): PolyMesh {
  const height = options.height ?? radius;
  const rings = options.rings ?? 3;
  const profile: Point2[] = Array.from({ length: rings + 1 }, (_, j) => {
    const a = (TAU / 4) * (j / rings);
    return [radius * dcos(a), height * dsin(a)];
  });
  profile[rings] = [0, height]; // the exact pole, so it welds to one point
  return lathe(profile, { segments: options.segments ?? 8 });
}
