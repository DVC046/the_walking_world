// The broken aqueduct (docs/game/compendium/ashen-marches.md#broken-aqueduct), from code: two bays of great arches on
// battered piers, a dry channel over them, a row of small arches still standing on the first bay; the second has lost its
// crown and lies in blocks at the foot of its last pier. Each arch is a ring of its own stones, so its edge reads from the
// game's height. Its courses are the client's (rendering/materials/masonry.ts). A landmark (docs/game/01-world.md#landmarks)
// on a map's `L` anchor, its length along x.
import { bevelBox, defineAsset, type Point2, type PolyMesh, prism, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';

const SIZE: Vec3 = [7, 7, 2];

/** An outline in the wall's own plane (x, y), `depth` m thick about z 0. */
const wall = (outline: readonly Point2[], depth: number): PolyMesh =>
  prism(outline, depth).map(([x, h, y]) => [x, y, depth / 2 - h]);

/** The points of an arch's round from angle `a` to `b` (0: its right foot), radius `r`, about (cx, cy). */
const round = (cx: number, cy: number, r: number, a: number, b: number, n: number): Point2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / n;
    return [cx + r * dcos(t), cy + r * dsin(t)];
  });

/** An arch's stones one by one, standing a little proud of the wall, the keystone longer. */
function ring(
  cx: number,
  cy: number,
  r: number,
  thick: number,
  depth: number,
  n: number,
  upTo = n,
): PolyMesh[] {
  const gap = 0.02;
  return Array.from({ length: upTo }, (_, i) => {
    const a = (Math.PI * (i + gap)) / n;
    const b = (Math.PI * (i + 1 - gap)) / n;
    const out = r + thick + (i === (n - 1) / 2 ? 0.14 : 0);
    return wall(
      [
        [cx + r * dcos(a), cy + r * dsin(a)],
        [cx + out * dcos(a), cy + out * dsin(a)],
        [cx + out * dcos(b), cy + out * dsin(b)],
        [cx + r * dcos(b), cy + r * dsin(b)],
      ],
      depth,
    );
  });
}

const SPRING = 2.9;
const R = 1.05;
const DECK = 4.45;

export default defineAsset({
  id: 'broken_aqueduct',
  category: 'structure',
  size: SIZE,
  slots: ['ruin', 'ruin_dark'],
  build({ m, rng }) {
    const wear = rng.fork('wear');
    const put = (mesh: PolyMesh, slot: 'ruin' | 'ruin_dark' = 'ruin') =>
      m.part(
        mesh.map(([x, y, z]) => [
          Math.min(SIZE[0] / 2, Math.max(-SIZE[0] / 2, x)),
          Math.min(SIZE[1], Math.max(0, y)),
          Math.min(SIZE[2] / 2, Math.max(-SIZE[2] / 2, z)),
        ]),
        { slot },
      );
    const block = (size: Vec3, at: Vec3, turn: Vec3 = [0, 0, 0]) =>
      put(
        bevelBox(size, 0.05)
          .jitter(wear, 0.018)
          .rotate(...turn)
          .translate(at),
      );

    // Three piers: a plinth, a leaning shaft, the block the arches spring from. The last is broken short.
    for (const [x, top] of [
      [-2.95, SPRING],
      [0, SPRING],
      [2.95, 2.35],
    ] as const) {
      const s = x > 2 ? 0.98 : 1;
      block([1.08 * s, 0.42, 1.98], [x, 0.21, 0]);
      const shaft = bevelBox([0.9, top - 0.6, 1.66], 0.05).map(([a, b, c]) => {
        const k = 1 - 0.07 * (b / top + 0.5);
        return [a * k, b, c * k];
      });
      put(shaft.translate([x, 0.42 + (top - 0.6) / 2, 0]));
      if (top === SPRING) block([1.0, 0.2, 1.72], [x, SPRING - 0.1, 0]);
    }
    // The first bay whole, and the second as far as it holds: the wall over the arches, stepped where it broke.
    const c1 = -1.475;
    const c2 = 1.475;
    put(
      wall(
        [
          [-3.38, SPRING],
          [c1 - R - 0.02, SPRING],
          ...round(c1, SPRING, R + 0.02, Math.PI, 0, 8),
          [-0.4, SPRING],
          [-0.4, DECK],
          [-3.38, DECK],
        ],
        1.42,
      ),
      'ruin_dark',
    );
    put(
      wall(
        [
          [-0.4, SPRING],
          [c2 - R - 0.02, SPRING],
          ...round(c2, SPRING, R + 0.02, Math.PI, Math.PI * 0.56, 4),
          [1.42, 4.1],
          [1.12, 4.1],
          [1.12, DECK - 0.1],
          [0.78, DECK - 0.1],
          [0.78, DECK],
          [-0.4, DECK],
        ],
        1.42,
      ),
      'ruin_dark',
    );
    for (const s of ring(c1, SPRING, R, 0.3, 1.58, 9)) put(s);
    // Counted from its right foot, which fell: the left half of the second ring.
    for (const s of ring(c2, SPRING, R, 0.3, 1.58, 9).slice(5)) put(s);
    // The string course and the channel over it, its two sides broken at different lengths.
    block([4.2, 0.2, 1.86], [-1.38, DECK + 0.1, 0]);
    block([3.95, 0.5, 0.34], [-1.5, DECK + 0.45, 0.62]);
    block([3.2, 0.5, 0.34], [-1.88, DECK + 0.45, -0.62]);

    // The small tier: four short piers and three arches, its cap, the last arch open to the air.
    const low = DECK + 0.66;
    const step = 0.98;
    for (let i = 0; i < 4; i++) block([0.32, 0.72, 0.9], [-3.18 + i * step, low + 0.36, 0]);
    for (let i = 0; i < 3; i++) {
      const cx = -3.18 + (i + 0.5) * step;
      if (i < 2) for (const s of ring(cx, low + 0.72, 0.34, 0.16, 0.94, 5)) put(s);
      else for (const s of ring(cx, low + 0.72, 0.34, 0.16, 0.94, 5).slice(3)) put(s);
    }
    block([2.3, 0.24, 1.06], [-2.3, low + 1.35, 0]);
    block([1.2, 0.27, 0.9], [-2.85, 6.86, 0]);

    // What fell: the crown's stones and a length of the channel at the last pier's foot.
    const fell: [Vec3, Vec3, Vec3][] = [
      [
        [0.95, 0.5, 0.62],
        [1.35, 0.27, 0.42],
        [0.5, 0.12, 0.08],
      ],
      [
        [0.6, 0.42, 0.5],
        [2.02, 0.22, -0.5],
        [1.3, -0.1, 0.2],
      ],
      [
        [0.5, 0.36, 0.46],
        [1.28, 0.2, -0.52],
        [0.2, 0.2, -0.1],
      ],
      [
        [0.72, 0.4, 0.4],
        [1.72, 0.66, 0.1],
        [0.9, 0.3, 0.35],
      ],
      [
        [0.42, 0.3, 0.38],
        [0.86, 0.17, 0.2],
        [2.1, 0.1, 0],
      ],
      [
        [0.66, 0.34, 0.5],
        [2.92, 2.55, 0.25],
        [0.3, 0.06, 0.1],
      ],
      [
        [0.5, 0.26, 0.5],
        [2.84, 2.48, -0.44],
        [0.9, -0.05, -0.08],
      ],
    ];
    for (const [size, at, turn] of fell) block(size, at, turn);
  },
});
