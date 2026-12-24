import { Rng } from '@ww/shared';
import { describe, expect, it } from 'vitest';
import { hashMesh, toMesh, triangleCount } from './mesh';
import { merge, type PolyMesh } from './poly';
import { bevelBox, box, cone, cylinder, dome, lathe, plate, prism } from './primitives';
import type { Vec3 } from './vec';

const PI = Math.PI;
/** A regular n-gon's area relative to its circumscribed circle. */
const ngon = (n: number) => (n / (2 * PI)) * Math.sin((2 * PI) / n);
/** A box with every edge chamfered by r: the inner box grown by an octahedron. */
const bevelVolume = (a: number, b: number, c: number, r: number) => {
  const [x, y, z] = [a - 2 * r, b - 2 * r, c - 2 * r];
  return x * y * z + 2 * r * (x * y + y * z + x * z) + 2 * r * r * (x + y + z) + (4 / 3) * r * r * r;
};

const closed: [string, () => PolyMesh, number, Vec3, number][] = [
  // name, build, volume, a point inside, triangles
  ['box', () => box([2, 1, 3]), 6, [0, 0, 0], 12],
  ['bevelBox', () => bevelBox([2, 1, 3], 0.2), bevelVolume(2, 1, 3, 0.2), [0, 0, 0], 44],
  ['plate', () => plate(2, 1, 0.2, 0.05), bevelVolume(2, 0.2, 1, 0.05), [0, 0.1, 0], 44],
  ['cylinder', () => cylinder(1, 1, 2, 8), 2 * 8 * 0.5 * Math.sin(PI / 4), [0, 1, 0], 28],
  [
    'frustum',
    () => cylinder(1, 0.5, 2, 48),
    ((2 * PI * (1 + 0.5 + 0.25)) / 3) * ngon(48),
    [0, 1, 0],
    4 * 48 - 4,
  ],
  ['cone', () => cone(1, 2, 48), ((2 * PI) / 3) * ngon(48), [0, 0.5, 0], 48 + 46],
  [
    'square prism',
    () =>
      prism(
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        2,
      ),
    2,
    [0.5, 1, 0.5],
    12,
  ],
  // An L: concave, wound the other way.
  [
    'L prism',
    () =>
      prism(
        [
          [0, 0],
          [0, 2],
          [1, 2],
          [1, 1],
          [2, 1],
          [2, 0],
        ],
        1,
      ),
    3,
    [0.5, 0.5, 0.5],
    20,
  ],
];

describe('the primitives', () => {
  for (const [name, build, volume, inside, triangles] of closed) {
    it(`${name}: watertight, outward, its volume, its triangles, byte-stable`, () => {
      const mesh = build();
      expect(mesh.isWatertight()).toBe(true);
      // The deterministic sine is good to about 1e-7: a tenth of a micrometre.
      expect(mesh.volume()).toBeCloseTo(volume, 6);
      if (!name.startsWith('L')) expect(mesh.facesPointAwayFrom(inside)).toBe(true);
      expect(triangleCount(toMesh(mesh))).toBe(triangles);
      expect(hashMesh(toMesh(build()))).toBe(hashMesh(toMesh(mesh)));
    });
  }

  it('a dome is a closed half sphere on the floor, its pole one point', () => {
    const d = dome(1, { segments: 32, rings: 16 });
    expect(d.isWatertight()).toBe(true);
    expect(d.facesPointAwayFrom([0, 0.3, 0])).toBe(true);
    expect(d.volume() / ((2 / 3) * PI)).toBeGreaterThan(0.97);
    const { min, max } = d.bounds();
    for (const [v, want] of [...min.map((v, k) => [v, [-1, 0, -1][k]]), ...max.map((v) => [v, 1])])
      expect(v).toBeCloseTo(want as number, 6);
    const low = dome(0.5);
    expect(triangleCount(toMesh(low))).toBe(16 * 2 + 8 + 6);
  });

  it('a lathe turns a profile, open or capped', () => {
    const urn = lathe([
      [0.3, 0],
      [0.5, 0.4],
      [0.2, 0.8],
    ]);
    expect(urn.isWatertight()).toBe(true);
    expect(
      lathe(
        [
          [0.3, 0],
          [0.3, 1],
        ],
        { caps: false },
      ).isWatertight(),
    ).toBe(false);
  });
});

describe('the transforms', () => {
  it('mirror reflects and keeps the faces outward; symmetric adds the mirror image', () => {
    const half = box([1, 1, 1]).translate([1, 0.5, 0]);
    const mirrored = half.clone().mirror('x');
    expect(mirrored.bounds()).toEqual({ min: [-1.5, 0, -0.5], max: [-0.5, 1, 0.5] });
    expect(mirrored.volume()).toBeCloseTo(1, 12);
    expect(mirrored.facesPointAwayFrom([-1, 0.5, 0])).toBe(true);
    const both = half.clone().symmetric('x');
    expect(both.volume()).toBeCloseTo(2, 12);
    expect(both.bounds().min[0]).toBe(-1.5);
  });

  it('rotate turns by deterministic math; translate and scale move and size', () => {
    const b = box([2, 1, 1]).rotate(PI / 2);
    const { min, max } = b.bounds();
    expect(max[2] - min[2]).toBeCloseTo(2, 6);
    expect(box([1, 1, 1]).scale([2, 3, 4]).volume()).toBeCloseTo(24, 12);
    expect(box([1, 1, 1]).scale([-1, 1, 1]).volume()).toBeCloseTo(1, 12);
  });

  it('jitter draws from the named fork: the same fork, the same stone; still closed', () => {
    const a = bevelBox([1, 1, 1], 0.1).jitter(new Rng('asset/x').fork('wear'), 0.02);
    const b = bevelBox([1, 1, 1], 0.1).jitter(new Rng('asset/x').fork('wear'), 0.02);
    const c = bevelBox([1, 1, 1], 0.1).jitter(new Rng('asset/x').fork('cracks'), 0.02);
    expect(hashMesh(toMesh(a))).toBe(hashMesh(toMesh(b)));
    expect(hashMesh(toMesh(a))).not.toBe(hashMesh(toMesh(c)));
    expect(a.isWatertight()).toBe(true);
    for (const p of a.positions) for (const v of p) expect(Math.abs(v)).toBeLessThanOrEqual(0.52);
  });

  it('merge joins meshes without touching them', () => {
    const one = box([1, 1, 1]);
    const two = box([1, 1, 1]).translate([2, 0, 0]);
    const both = merge(one, two);
    expect(both.faces).toHaveLength(12);
    expect(both.volume()).toBeCloseTo(2, 12);
    expect(one.positions).toHaveLength(8);
  });
});

describe('flat normals', () => {
  it('every vertex of a face carries the face normal: facets, never smoothed', () => {
    const mesh = toMesh(cylinder(1, 1, 1, 8));
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]] as [
        number,
        number,
        number,
      ];
      const n = (i: number) => [mesh.normals[3 * i], mesh.normals[3 * i + 1], mesh.normals[3 * i + 2]];
      expect(n(b)).toEqual(n(a));
      expect(n(c)).toEqual(n(a));
    }
  });
});
